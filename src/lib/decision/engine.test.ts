import { describe, expect, it } from 'vitest'
import {
  DecisionError,
  cancelSession,
  chooseFallback,
  confirmOverlap,
  createSession,
  drawFromOverlap,
  expireIfNeeded,
  fallbackProposals,
  rankOverlap,
  submitPicks,
  tiedTop,
  vetoAvailable,
  vetoRestaurant,
  viewFor,
} from './engine'
import { EMPTY_FILTERS, type DecisionSession, type Veto } from './types'
import { weekStart } from './week'

const T0 = new Date('2026-11-11T18:00:00Z') // Wednesday evening
const IDS = ['a', 'b', 'c', 'd', 'e', 'f']

function fresh(overrides: Partial<Parameters<typeof createSession>[0]> = {}): DecisionSession {
  return createSession({
    id: 's1',
    coupleId: 'c1',
    filters: EMPTY_FILTERS,
    candidateIds: IDS,
    now: T0,
    ...overrides,
  })
}

function both(owner: string[], partner: string[], s = fresh()): DecisionSession {
  return submitPicks(submitPicks(s, 'owner', owner, T0), 'partner', partner, T0)
}

function code(fn: () => unknown): string | undefined {
  try {
    fn()
  } catch (e) {
    if (e instanceof DecisionError) return e.code
    throw e
  }
  return undefined
}

describe('weekStart (Monday in Belgrade time)', () => {
  it('maps every day of a week to its Monday', () => {
    expect(weekStart(new Date('2026-11-09T12:00:00Z'))).toBe('2026-11-09') // Mon
    expect(weekStart(new Date('2026-11-11T12:00:00Z'))).toBe('2026-11-09') // Wed
    expect(weekStart(new Date('2026-11-15T12:00:00Z'))).toBe('2026-11-09') // Sun
  })

  it('rolls over at Monday 00:00 local time in winter (UTC+1)', () => {
    expect(weekStart(new Date('2026-11-08T22:59:59Z'))).toBe('2026-11-02') // Sun 23:59:59
    expect(weekStart(new Date('2026-11-08T23:00:00Z'))).toBe('2026-11-09') // Mon 00:00:00
  })

  it('rolls over at Monday 00:00 local time in summer (UTC+2)', () => {
    expect(weekStart(new Date('2026-07-05T21:59:59Z'))).toBe('2026-06-29')
    expect(weekStart(new Date('2026-07-05T22:00:00Z'))).toBe('2026-07-06')
  })

  it('handles the spring daylight-saving change (Sun 29 Mar 2026)', () => {
    expect(weekStart(new Date('2026-03-29T12:00:00Z'))).toBe('2026-03-23') // Sunday, CEST
    expect(weekStart(new Date('2026-03-29T21:59:59Z'))).toBe('2026-03-23') // Sun 23:59:59 CEST
    expect(weekStart(new Date('2026-03-29T22:00:00Z'))).toBe('2026-03-30') // Mon 00:00 CEST
  })

  it('crosses a year boundary', () => {
    expect(weekStart(new Date('2027-01-01T12:00:00Z'))).toBe('2026-12-28')
  })
})

describe('submitting picks', () => {
  it('stays in picking until both have chosen', () => {
    const s = submitPicks(fresh(), 'owner', ['a'], T0)
    expect(s.status).toBe('picking')
    expect(s.picks).toEqual({ owner: ['a'], partner: null })
  })

  it('gives the same result whichever person picks first', () => {
    const x = both(['a', 'b'], ['b', 'c'])
    const y = submitPicks(submitPicks(fresh(), 'partner', ['b', 'c'], T0), 'owner', ['a', 'b'], T0)
    expect(x.status).toBe('revealed')
    expect(y.status).toBe('revealed')
    expect(rankOverlap(x)).toEqual(rankOverlap(y))
  })

  it('rejects empty, oversized, duplicate and unknown picks', () => {
    expect(code(() => submitPicks(fresh(), 'owner', [], T0))).toBe('no_picks')
    expect(code(() => submitPicks(fresh(), 'owner', ['a', 'b', 'c', 'd'], T0))).toBe('too_many_picks')
    expect(code(() => submitPicks(fresh(), 'owner', ['a', 'a'], T0))).toBe('duplicate')
    expect(code(() => submitPicks(fresh(), 'owner', ['zzz'], T0))).toBe('not_in_candidates')
  })

  it('allows 1, 2 or 3 picks', () => {
    for (const picks of [['a'], ['a', 'b'], ['a', 'b', 'c']]) {
      expect(submitPicks(fresh(), 'owner', picks, T0).picks.owner).toEqual(picks)
    }
  })

  it('locks picks once submitted', () => {
    const s = submitPicks(fresh(), 'owner', ['a'], T0)
    expect(code(() => submitPicks(s, 'owner', ['b'], T0))).toBe('already_submitted')
  })

  it('does not mutate the input session', () => {
    const s = fresh()
    submitPicks(s, 'owner', ['a'], T0)
    expect(s.picks.owner).toBeNull()
  })
})

describe('overlap', () => {
  it('reveals only places both picked', () => {
    const s = both(['a', 'b', 'c'], ['c', 'd', 'e'])
    expect(s.status).toBe('revealed')
    expect(rankOverlap(s).map((p) => p.id)).toEqual(['c'])
  })

  it('orders several matches by combined rank (1st+1st beats 3rd+3rd)', () => {
    // owner ranks a,b,c; partner ranks a,d,c. Score = rank + rank.
    const s = both(['a', 'b', 'c'], ['a', 'd', 'c'])
    expect(rankOverlap(s).map((p) => [p.id, p.score])).toEqual([
      ['a', 2],
      ['c', 6],
    ])
    expect(tiedTop(s)).toEqual(['a'])
  })

  it('treats a swapped first and second choice as a tie', () => {
    const s = both(['a', 'b'], ['b', 'a'])
    expect(tiedTop(s).sort()).toEqual(['a', 'b'])
  })

  it('reports ties at the top only', () => {
    const s = both(['a', 'b', 'c'], ['b', 'a', 'c'])
    expect(rankOverlap(s).map((p) => p.score)).toEqual([3, 3, 6])
    expect(tiedTop(s).sort()).toEqual(['a', 'b'])
  })

  it('uses the candidate order to keep tied places in a stable order', () => {
    const s = both(['b', 'a'], ['a', 'b'])
    expect(rankOverlap(s).map((p) => p.id)).toEqual(['a', 'b'])
  })
})

describe('deciding from the overlap', () => {
  it('confirms a matched place', () => {
    const s = confirmOverlap(both(['a'], ['a']), 'a', T0)
    expect(s).toMatchObject({ status: 'decided', decidedRestaurantId: 'a', decidedVia: 'overlap' })
  })

  it('refuses a place that was not matched', () => {
    expect(code(() => confirmOverlap(both(['a'], ['a']), 'b', T0))).toBe('not_in_options')
  })

  it('draws only among the tied best places', () => {
    const s = both(['a', 'b', 'c'], ['b', 'a', 'c']) // a,b tie at 3; c at 6
    expect(drawFromOverlap(s, () => 0, T0).decidedRestaurantId).toBe('a')
    expect(drawFromOverlap(s, () => 0.99, T0).decidedRestaurantId).toBe('b')
    expect(drawFromOverlap(s, () => 0.5, T0).decidedVia).toBe('draw')
  })

  it('refuses to draw when there is no tie', () => {
    expect(code(() => drawFromOverlap(both(['a'], ['a']), () => 0, T0))).toBe('no_tie')
  })

  it('cannot decide twice', () => {
    const done = confirmOverlap(both(['a'], ['a']), 'a', T0)
    expect(code(() => confirmOverlap(done, 'a', T0))).toBe('wrong_phase')
  })
})

describe('fallback (no overlap)', () => {
  const noOverlap = () => both(['a', 'b', 'c'], ['d', 'e', 'f'])

  it('goes to the fallback, with the owner proposing and the partner choosing by default', () => {
    const s = noOverlap()
    expect(s.status).toBe('fallback')
    expect(fallbackProposals(s)).toEqual(['a', 'b', 'c'])
    expect(viewFor(s, 'partner', [], T0).fallback).toMatchObject({
      proposer: 'owner',
      chooser: 'partner',
    })
  })

  it('lets the proposer role be switched', () => {
    const s = both(['a'], ['d', 'e'], fresh({ fallbackProposer: 'partner' }))
    expect(fallbackProposals(s)).toEqual(['d', 'e'])
    expect(viewFor(s, 'owner', [], T0).fallback?.chooser).toBe('owner')
  })

  it('lets the chooser pick one of the proposals', () => {
    const s = chooseFallback(noOverlap(), 'partner', 'b', T0)
    expect(s).toMatchObject({ status: 'decided', decidedRestaurantId: 'b', decidedVia: 'fallback' })
  })

  it('stops the proposer choosing for them, or choosing outside the proposals', () => {
    expect(code(() => chooseFallback(noOverlap(), 'owner', 'a', T0))).toBe('not_allowed')
    expect(code(() => chooseFallback(noOverlap(), 'partner', 'd', T0))).toBe('not_in_options')
  })

  it('cannot choose before both have picked', () => {
    const s = submitPicks(fresh(), 'owner', ['a'], T0)
    expect(code(() => chooseFallback(s, 'partner', 'a', T0))).toBe('wrong_phase')
  })
})

describe('veto', () => {
  const aVeto = (participant: 'owner' | 'partner', at: string): Veto => ({
    id: 'v',
    coupleId: 'c1',
    participant,
    weekStart: weekStart(new Date(at)),
    sessionId: 'old',
    restaurantId: 'x',
    createdAt: at,
  })

  it('allows one veto per person per week', () => {
    expect(vetoAvailable([], 'owner', T0)).toBe(true)
    const used = [aVeto('owner', '2026-11-09T09:00:00Z')] // earlier the same week
    expect(vetoAvailable(used, 'owner', T0)).toBe(false)
    expect(vetoAvailable(used, 'partner', T0)).toBe(true) // the other person still has theirs
  })

  it('resets on Monday 00:00 Belgrade time', () => {
    const used = [aVeto('owner', '2026-11-11T09:00:00Z')]
    expect(vetoAvailable(used, 'owner', new Date('2026-11-15T22:59:59Z'))).toBe(false) // Sun 23:59
    expect(vetoAvailable(used, 'owner', new Date('2026-11-15T23:00:00Z'))).toBe(true) // Mon 00:00
  })

  it('removes a matched place and moves to the next match', () => {
    const s = both(['a', 'b'], ['a', 'b']) // a=2, b=4
    const { session, veto } = vetoRestaurant(s, 'owner', 'a', [], T0)
    expect(session.status).toBe('revealed')
    expect(rankOverlap(session).map((p) => p.id)).toEqual(['b'])
    expect(veto).toMatchObject({ participant: 'owner', restaurantId: 'a', sessionId: 's1' })
    expect(veto.weekStart).toBe('2026-11-09')
  })

  it('falls back when the veto removes the last match, excluding the vetoed place', () => {
    const s = both(['a', 'b'], ['a', 'c']) // only a overlaps; owner also proposed b
    const { session } = vetoRestaurant(s, 'partner', 'a', [], T0)
    expect(session.status).toBe('fallback')
    expect(fallbackProposals(session)).toEqual(['b'])
  })

  it('ends with no decision when the veto leaves nothing to choose', () => {
    const s = both(['a'], ['a']) // owner proposed only a
    const { session } = vetoRestaurant(s, 'owner', 'a', [], T0)
    expect(session).toMatchObject({ status: 'ended', endedReason: 'no_options' })
  })

  it('lets the fallback chooser veto a proposal, but not the proposer', () => {
    const s = both(['a', 'b', 'c'], ['d', 'e', 'f'])
    expect(code(() => vetoRestaurant(s, 'owner', 'a', [], T0))).toBe('not_allowed')
    const { session } = vetoRestaurant(s, 'partner', 'a', [], T0)
    expect(fallbackProposals(session)).toEqual(['b', 'c'])
    expect(session.status).toBe('fallback')
  })

  it('ends the session if the chooser vetoes the last proposal', () => {
    let s = both(['a'], ['d'])
    s = vetoRestaurant(s, 'partner', 'a', [], T0).session
    expect(s).toMatchObject({ status: 'ended', endedReason: 'no_options' })
  })

  it('refuses a second veto in the same week, even in another session', () => {
    const s = both(['a', 'b'], ['a', 'b'])
    const { veto } = vetoRestaurant(s, 'owner', 'a', [], T0)
    // A new session, started later in the same week.
    const sessionAt = (id: string, at: Date) => {
      const s = createSession({ id, coupleId: 'c1', filters: EMPTY_FILTERS, candidateIds: IDS, now: at })
      return submitPicks(submitPicks(s, 'owner', ['c', 'd'], at), 'partner', ['c', 'd'], at)
    }
    const friday = new Date('2026-11-13T18:00:00Z')
    const other = sessionAt('s2', friday)
    expect(code(() => vetoRestaurant(other, 'owner', 'c', [veto], friday))).toBe('veto_used')
    expect(vetoRestaurant(other, 'partner', 'c', [veto], friday).veto.participant).toBe('partner')

    // The following week the owner has a veto again.
    const tuesday = new Date('2026-11-17T18:00:00Z')
    const next = sessionAt('s3', tuesday)
    expect(vetoRestaurant(next, 'owner', 'c', [veto], tuesday).session.vetoedIds).toEqual(['c'])
  })

  it('refuses to veto a place that is not on the table, or at the wrong time', () => {
    expect(code(() => vetoRestaurant(both(['a'], ['a']), 'owner', 'z', [], T0))).toBe('not_in_options')
    expect(code(() => vetoRestaurant(fresh(), 'owner', 'a', [], T0))).toBe('wrong_phase')
    const done = confirmOverlap(both(['a'], ['a']), 'a', T0)
    expect(code(() => vetoRestaurant(done, 'owner', 'a', [], T0))).toBe('wrong_phase')
  })
})

describe('expiry and cancelling', () => {
  it('closes an unfinished session after 12 hours', () => {
    const s = submitPicks(fresh(), 'owner', ['a'], T0)
    const justBefore = new Date(T0.getTime() + 12 * 3_600_000 - 1)
    const justAfter = new Date(T0.getTime() + 12 * 3_600_000)
    expect(expireIfNeeded(s, justBefore).status).toBe('picking')
    expect(expireIfNeeded(s, justAfter)).toMatchObject({ status: 'ended', endedReason: 'expired' })
  })

  it('refuses every action after expiry', () => {
    const late = new Date(T0.getTime() + 13 * 3_600_000)
    expect(code(() => submitPicks(fresh(), 'owner', ['a'], late))).toBe('expired')
    const s = both(['a'], ['a'])
    expect(code(() => confirmOverlap(s, 'a', late))).toBe('expired')
    expect(code(() => vetoRestaurant(s, 'owner', 'a', [], late))).toBe('expired')
  })

  it('never expires a finished session', () => {
    const done = confirmOverlap(both(['a'], ['a']), 'a', T0)
    const late = new Date(T0.getTime() + 48 * 3_600_000)
    expect(expireIfNeeded(done, late).status).toBe('decided')
  })

  it('can be cancelled while open, but not once finished', () => {
    expect(cancelSession(fresh(), T0)).toMatchObject({ status: 'ended', endedReason: 'cancelled' })
    const done = confirmOverlap(both(['a'], ['a']), 'a', T0)
    expect(code(() => cancelSession(done, T0))).toBe('wrong_phase')
  })

  it('needs at least one candidate', () => {
    expect(code(() => fresh({ candidateIds: [] }))).toBe('no_candidates')
  })
})

describe('what each person can see', () => {
  it('hides the other person\'s picks until both have chosen', () => {
    const s = submitPicks(fresh(), 'owner', ['a', 'b', 'c'], T0)
    const view = viewFor(s, 'partner', [], T0)
    expect(view.myPicks).toBeNull()
    expect(view.otherHasPicked).toBe(true)
    expect(view.overlap).toEqual([])
    expect(JSON.stringify(view)).not.toMatch(/"picks"/)
  })

  it('reveals only the overlap, never non-matching picks', () => {
    const s = both(['a', 'b', 'c'], ['c', 'd', 'e'])
    const owner = viewFor(s, 'owner', [], T0)
    const partner = viewFor(s, 'partner', [], T0)
    expect(owner.overlap).toEqual(['c'])
    expect(partner.overlap).toEqual(['c'])
    // The partner's own picks stay theirs; the owner's non-matching picks a and b are not in their view.
    expect(partner.myPicks).toEqual(['c', 'd', 'e'])
    expect(JSON.stringify({ ...partner, candidateIds: [] })).not.toMatch(/"a"|"b"/)
    expect(JSON.stringify({ ...owner, candidateIds: [] })).not.toMatch(/"d"|"e"/)
  })

  it('in a fallback shows the proposer\'s picks but never the chooser\'s', () => {
    const s = both(['a', 'b', 'c'], ['d', 'e', 'f'])
    const view = viewFor(s, 'partner', [], T0)
    expect(view.fallback?.proposals).toEqual(['a', 'b', 'c'])
    expect(view.overlap).toEqual([])
    const owner = viewFor(s, 'owner', [], T0)
    expect(JSON.stringify({ ...owner, candidateIds: [] })).not.toMatch(/"d"|"e"|"f"/)
  })

  it('reports both people\'s veto availability', () => {
    const veto: Veto = {
      id: 'v', coupleId: 'c1', participant: 'owner', weekStart: '2026-11-09',
      sessionId: 'x', restaurantId: 'a', createdAt: T0.toISOString(),
    }
    expect(viewFor(fresh(), 'owner', [veto], T0).vetoAvailable).toEqual({ owner: false, partner: true })
  })

  it('shows an expired session as ended', () => {
    const view = viewFor(fresh(), 'owner', [], new Date(T0.getTime() + 13 * 3_600_000))
    expect(view).toMatchObject({ status: 'ended', endedReason: 'expired' })
  })
})
