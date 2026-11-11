import { beforeEach, describe, expect, it } from 'vitest'
import type { AppEvent } from '@/domain/types'
import { DecisionError } from '@/lib/decision/engine'
import { EMPTY_FILTERS } from '@/lib/decision/types'
import { createLocalServices } from './index'
import { clearAll, readJson } from './storage'
import type { Services } from '../ports'

let clock = new Date('2026-11-11T18:00:00Z') // Wednesday
const advance = (hours: number) => {
  clock = new Date(clock.getTime() + hours * 3_600_000)
}

let s: Services
const COUPLE = 'couple-1'
const IDS = ['a', 'b', 'c', 'd', 'e', 'f']

const events = () => readJson<AppEvent[]>('events', [])
const names = () => events().map((e) => e.name)

async function start() {
  return s.sessions.create({ coupleId: COUPLE, filters: EMPTY_FILTERS, candidateIds: IDS })
}

async function reject(p: Promise<unknown>): Promise<string> {
  try {
    await p
  } catch (e) {
    if (e instanceof DecisionError) return e.code
    throw e
  }
  return 'resolved'
}

beforeEach(() => {
  clearAll()
  clock = new Date('2026-11-11T18:00:00Z')
  s = createLocalServices({ now: () => clock, rng: () => 0 })
})

describe('a full session with an overlap', () => {
  it('goes from start to decision and records the events', async () => {
    const session = await start()
    expect(session.status).toBe('picking')

    await s.sessions.markPartnerJoined(session.id, 'link')
    await s.sessions.markPartnerJoined(session.id, 'link') // second open does not count again

    await s.sessions.submitPicks(session.id, 'owner', ['a', 'b', 'c'])
    const waiting = await s.sessions.getView(session.id, 'partner')
    expect(waiting?.otherHasPicked).toBe(true)
    expect(waiting?.overlap).toEqual([])

    const revealed = await s.sessions.submitPicks(session.id, 'partner', ['c', 'd', 'e'])
    expect(revealed.status).toBe('revealed')
    expect(revealed.overlap).toEqual(['c'])

    const decided = await s.sessions.confirm(session.id, 'owner', 'c')
    expect(decided).toMatchObject({ status: 'decided', decidedRestaurantId: 'c', decidedVia: 'overlap' })

    expect(names()).toEqual([
      'session_started',
      'partner_joined',
      'overlap_found',
      'session_decided',
    ])
    expect(events().find((e) => e.name === 'partner_joined')?.props).toMatchObject({ via: 'link' })
    expect(events().find((e) => e.name === 'overlap_found')?.props).toMatchObject({ matches: 1 })
  })
})

describe('a session with no overlap', () => {
  it('falls back and lets the partner choose among the owner\'s picks', async () => {
    const { id } = await start()
    await s.sessions.submitPicks(id, 'owner', ['a', 'b'])
    const view = await s.sessions.submitPicks(id, 'partner', ['d', 'e', 'f'])
    expect(view.status).toBe('fallback')
    expect(view.fallback).toEqual({ proposer: 'owner', chooser: 'partner', proposals: ['a', 'b'] })
    expect(names()).not.toContain('overlap_found')

    expect(await reject(s.sessions.chooseFallback(id, 'owner', 'a'))).toBe('not_allowed')
    const done = await s.sessions.chooseFallback(id, 'partner', 'b')
    expect(done).toMatchObject({ status: 'decided', decidedVia: 'fallback', decidedRestaurantId: 'b' })
    expect(events().filter((e) => e.name === 'session_decided')[0]?.props).toMatchObject({ via: 'fallback' })
  })
})

describe('privacy through the repository', () => {
  it('never returns the other person\'s non-matching picks', async () => {
    const { id } = await start()
    await s.sessions.submitPicks(id, 'owner', ['a', 'b', 'c'])
    await s.sessions.submitPicks(id, 'partner', ['c', 'd', 'e'])
    const view = await s.sessions.getView(id, 'owner')
    const text = JSON.stringify({ ...view, candidateIds: [] })
    expect(text).not.toMatch(/"d"|"e"/)
  })
})

describe('veto across sessions', () => {
  it('allows one veto per person per week and resets on Monday', async () => {
    const first = await start()
    await s.sessions.submitPicks(first.id, 'owner', ['a', 'b'])
    await s.sessions.submitPicks(first.id, 'partner', ['a', 'b'])
    const afterVeto = await s.sessions.veto(first.id, 'partner', 'a')
    expect(afterVeto.overlap).toEqual(['b'])
    expect(afterVeto.vetoAvailable).toEqual({ owner: true, partner: false })
    await s.sessions.confirm(first.id, 'owner', 'b')

    advance(48) // Friday, same week
    const second = await start()
    await s.sessions.submitPicks(second.id, 'owner', ['c', 'd'])
    await s.sessions.submitPicks(second.id, 'partner', ['c', 'd'])
    expect(await reject(s.sessions.veto(second.id, 'partner', 'c'))).toBe('veto_used')
    expect((await s.sessions.veto(second.id, 'owner', 'c')).overlap).toEqual(['d'])
    await s.sessions.cancel(second.id, 'owner')

    advance(72) // Monday of the next week
    const third = await start()
    await s.sessions.submitPicks(third.id, 'owner', ['e'])
    await s.sessions.submitPicks(third.id, 'partner', ['e'])
    expect((await s.sessions.getView(third.id, 'partner'))?.vetoAvailable).toEqual({
      owner: true,
      partner: true,
    })
  })
})

describe('active sessions', () => {
  it('has one open session per couple; starting another cancels the old one', async () => {
    const first = await start()
    expect((await s.sessions.getActive(COUPLE, 'owner'))?.id).toBe(first.id)

    const second = await start()
    expect((await s.sessions.getActive(COUPLE, 'owner'))?.id).toBe(second.id)
    expect(await s.sessions.getView(first.id, 'owner')).toMatchObject({
      status: 'ended',
      endedReason: 'cancelled',
    })
  })

  it('is empty for another couple, and once the session is decided', async () => {
    const { id } = await start()
    expect(await s.sessions.getActive('other-couple', 'owner')).toBeNull()
    await s.sessions.submitPicks(id, 'owner', ['a'])
    await s.sessions.submitPicks(id, 'partner', ['a'])
    await s.sessions.confirm(id, 'owner', 'a')
    expect(await s.sessions.getActive(COUPLE, 'owner')).toBeNull()
  })

  it('stops showing a session after it expires', async () => {
    const { id } = await start()
    advance(13)
    expect(await s.sessions.getActive(COUPLE, 'owner')).toBeNull()
    expect(await s.sessions.getView(id, 'owner')).toMatchObject({ status: 'ended', endedReason: 'expired' })
    expect(await reject(s.sessions.submitPicks(id, 'owner', ['a']))).toBe('expired')
  })

  it('lists a couple\'s sessions newest first', async () => {
    await start()
    advance(1)
    const later = await start()
    const list = await s.sessions.listForCouple(COUPLE)
    expect(list).toHaveLength(2)
    expect(list[0]?.id).toBe(later.id)
  })
})

describe('draw', () => {
  it('breaks a tie using the injected randomness and records it', async () => {
    const { id } = await start()
    await s.sessions.submitPicks(id, 'owner', ['a', 'b'])
    const view = await s.sessions.submitPicks(id, 'partner', ['b', 'a'])
    expect(view.tiedTop.sort()).toEqual(['a', 'b'])
    const done = await s.sessions.draw(id, 'owner')
    expect(done).toMatchObject({ status: 'decided', decidedVia: 'draw' })
    expect(['a', 'b']).toContain(done.decidedRestaurantId)
  })
})
