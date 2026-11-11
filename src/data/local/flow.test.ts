import { beforeEach, describe, expect, it } from 'vitest'
import { recordCheckIn } from '@/features/checkin/actions'
import { budgetStatus } from '@/lib/budget'
import { placeHistory } from '@/lib/checkin/history'
import { findPendingCheckIn } from '@/lib/checkin/pending'
import { buildCandidates } from '@/lib/decision/candidates'
import { EMPTY_FILTERS } from '@/lib/decision/types'
import { computeMetrics } from '@/lib/metrics'
import { localDateString } from '@/lib/time'
import { createLocalServices } from './index'
import { clearAll } from './storage'
import type { Services } from '../ports'

/**
 * The whole product loop through the real services: a couple decides where to
 * eat, is asked the next morning, builds a guide, and the analytics see all of it.
 */
let clock = new Date()
let s: Services

beforeEach(() => {
  clearAll()
  // A Tuesday evening. Fixed so the "morning after" is predictable.
  clock = new Date('2026-11-10T18:00:00Z')
  s = createLocalServices({ now: () => clock, rng: () => 0 })
})

const advance = (hours: number) => {
  clock = new Date(clock.getTime() + hours * 3_600_000)
}

describe('from first session to shareable guide', () => {
  it('works end to end', async () => {
    // 1. A couple and a want-to-try place.
    const couple = await s.couples.create({ ownerId: 'u1', ownerName: 'Ana', partnerName: 'Marko' })
    await s.couples.update(couple.id, { monthlyBudget: 30000 })
    const all = await s.restaurants.list()
    const kafana = all.find((r) => r.slug === 'kafana-dva-hrasta')!
    await s.wishlist.add({ coupleId: couple.id, restaurantId: kafana.id, note: 'burek', addedBy: 'owner' })

    // 2. Tuesday evening: a session. The want-to-try place is offered first.
    const wishlistIds = new Set((await s.wishlist.list(couple.id)).map((w) => w.restaurantId))
    const offered = buildCandidates({
      restaurants: all, wishlistIds, goBackIds: new Set(), visitedIds: new Set(),
      filters: EMPTY_FILTERS, seed: 'flow',
    })
    expect(offered[0]?.id).toBe(kafana.id)
    const session = await s.sessions.create({
      coupleId: couple.id, filters: EMPTY_FILTERS, candidateIds: offered.map((r) => r.id),
    })
    await s.sessions.markPartnerJoined(session.id, 'link')
    await s.sessions.submitPicks(session.id, 'owner', [kafana.id, offered[1]!.id])
    const revealed = await s.sessions.submitPicks(session.id, 'partner', [kafana.id])
    expect(revealed.overlap).toEqual([kafana.id])
    advance(0.01) // a few seconds later
    const decided = await s.sessions.confirm(session.id, 'partner', kafana.id)
    expect(decided).toMatchObject({ status: 'decided', decidedRestaurantId: kafana.id })

    // 3. No check-in yet that night; there is one the next morning.
    const sessions = () => s.sessions.listForCouple(couple.id)
    expect(findPendingCheckIn(await sessions(), await s.checkIns.listForCouple(couple.id), clock)).toBeNull()
    clock = new Date('2026-11-11T08:00:00Z') // 09:00 Wednesday in Belgrade
    const pending = findPendingCheckIn(await sessions(), await s.checkIns.listForCouple(couple.id), clock)
    expect(pending?.id).toBe(session.id)

    // 4. They answer, add a tip and what they spent.
    const { checkIn, removedFromList } = await recordCheckIn(s, {
      coupleId: couple.id, sessionId: session.id, restaurantId: kafana.id, verdict: 'yes',
      visitedOn: localDateString(new Date(pending!.decidedAt!)), by: 'owner',
    })
    expect(removedFromList).toBe(true)
    await s.checkIns.update(checkIn.id, { dishNotes: 'get the lamb neck', amountSpent: 5200, occasionTags: ['parents'] })
    expect(findPendingCheckIn(await sessions(), await s.checkIns.listForCouple(couple.id), clock)).toBeNull()

    // 5. The budget, and what they'd go back to, are updated.
    const log = await s.checkIns.listForCouple(couple.id)
    expect(budgetStatus(30000, log, clock)).toMatchObject({ spent: 5200, left: 24800 })
    expect(placeHistory(log).goBackIds.has(kafana.id)).toBe(true)

    // 6. The guide: private until shared; then public, and private details stay private.
    const guide = await s.guides.getForCouple(couple.id)
    expect(await s.guides.getPublicBySlug(guide.slug)).toBeNull()
    await s.guides.update(couple.id, { isPublic: true })
    const publicGuide = await s.guides.getPublicBySlug(guide.slug)
    expect(publicGuide?.groups[0]).toMatchObject({ id: 'parents' })
    expect(publicGuide?.groups[0]?.places[0]).toMatchObject({ name: 'Kafana Dva Hrasta', dishNotes: 'get the lamb neck' })
    const json = JSON.stringify(publicGuide)
    expect(json).not.toContain('5200')
    expect(json).not.toContain(couple.id)
    await s.guides.recordView(guide.slug)
    s.events.track({ name: 'guide_shared', coupleId: couple.id, actor: 'owner', props: { via: 'copy' } })

    // 7. The analytics saw the whole loop.
    const events = await s.events.list()
    expect(events.map((e) => e.name)).toEqual([
      'session_started', 'partner_joined', 'overlap_found', 'session_decided',
      'check_in_completed', 'guide_viewed', 'guide_shared',
    ])
    const metrics = computeMetrics(events, new Date(), 2)
    const week = metrics.weeks.find((w) => w.sessionsStarted > 0)
    expect(week).toMatchObject({
      activeCouples: 1, sessionsStarted: 1, sessionsDecided: 1, decisionRatePct: 100,
      partnerJoined: 1, overlapFound: 1, checkIns: 1, guideShared: 1, guideViews: 1,
    })
  })
})
