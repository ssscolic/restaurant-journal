import { describe, expect, it } from 'vitest'
import type { CheckIn } from '@/domain/types'
import { EMPTY_FILTERS, type DecisionSession } from '@/lib/decision/types'
import { CHECK_IN_WINDOW_DAYS, checkInDue, findPendingCheckIn } from './pending'

function decided(id: string, decidedAt: string, over: Partial<DecisionSession> = {}): DecisionSession {
  return {
    id,
    coupleId: 'couple',
    filters: EMPTY_FILTERS,
    candidateIds: ['a'],
    status: 'decided',
    createdAt: decidedAt,
    picks: { owner: ['a'], partner: ['a'] },
    fallbackProposer: 'owner',
    vetoedIds: [],
    decidedRestaurantId: 'a',
    decidedVia: 'overlap',
    decidedAt,
    endedReason: null,
    endedAt: null,
    partnerJoinedAt: null,
    ...over,
  }
}

const answer = (sessionId: string, verdict: CheckIn['verdict'] = 'yes'): CheckIn => ({
  id: `c-${sessionId}`, coupleId: 'couple', sessionId, restaurantId: 'a', verdict,
  dishNotes: '', amountSpent: null, occasionTags: [], visitedOn: '2026-11-10', by: 'owner',
  createdAt: '2026-11-11T08:00:00Z', updatedAt: '2026-11-11T08:00:00Z',
})

describe('checkInDue: the morning after', () => {
  const tuesdayEvening = '2026-11-10T19:00:00Z' // 20:00 in Belgrade (CET)

  it('is not due the same evening or overnight', () => {
    expect(checkInDue(tuesdayEvening, new Date('2026-11-10T21:00:00Z'))).toBe(false)
    expect(checkInDue(tuesdayEvening, new Date('2026-11-10T23:30:00Z'))).toBe(false) // 00:30 Wed
  })

  it('becomes due at 06:00 local the next day', () => {
    expect(checkInDue(tuesdayEvening, new Date('2026-11-11T04:59:59Z'))).toBe(false) // 05:59
    expect(checkInDue(tuesdayEvening, new Date('2026-11-11T05:00:00Z'))).toBe(true) // 06:00
    expect(checkInDue(tuesdayEvening, new Date('2026-11-11T20:00:00Z'))).toBe(true)
  })

  it('uses summer time too (UTC+2)', () => {
    const summer = '2026-07-14T19:00:00Z' // 21:00 CEST
    expect(checkInDue(summer, new Date('2026-07-15T03:59:59Z'))).toBe(false) // 05:59
    expect(checkInDue(summer, new Date('2026-07-15T04:00:00Z'))).toBe(true) // 06:00
  })

  it('counts a decision made just after midnight as that day\'s meal', () => {
    const afterMidnight = '2026-11-10T23:30:00Z' // 00:30 Wed 11 Nov local
    expect(checkInDue(afterMidnight, new Date('2026-11-11T20:00:00Z'))).toBe(false) // still the same day
    expect(checkInDue(afterMidnight, new Date('2026-11-12T04:59:00Z'))).toBe(false)
    expect(checkInDue(afterMidnight, new Date('2026-11-12T05:00:00Z'))).toBe(true)
  })

  it('stays due on later days at any hour', () => {
    expect(checkInDue(tuesdayEvening, new Date('2026-11-12T00:30:00Z'))).toBe(true) // 01:30 two days on
  })
})

describe('findPendingCheckIn', () => {
  const now = new Date('2026-11-11T08:00:00Z')

  it('finds a decided, due, unanswered session', () => {
    const s = decided('s1', '2026-11-10T19:00:00Z')
    expect(findPendingCheckIn([s], [], now)?.id).toBe('s1')
  })

  it('returns nothing before it is due, or when already answered or skipped', () => {
    const s = decided('s1', '2026-11-10T19:00:00Z')
    expect(findPendingCheckIn([s], [], new Date('2026-11-10T22:00:00Z'))).toBeNull()
    expect(findPendingCheckIn([s], [answer('s1')], now)).toBeNull()
    expect(findPendingCheckIn([s], [answer('s1', null)], now)).toBeNull() // "we didn't go"
  })

  it('ignores sessions that were not decided', () => {
    const ended = decided('s2', '2026-11-10T19:00:00Z', { status: 'ended', decidedRestaurantId: null })
    const picking = decided('s3', '2026-11-10T19:00:00Z', { status: 'picking', decidedAt: null })
    expect(findPendingCheckIn([ended, picking], [], now)).toBeNull()
  })

  it('asks about the most recent meal first', () => {
    const older = decided('old', '2026-11-05T19:00:00Z')
    const newer = decided('new', '2026-11-10T19:00:00Z')
    expect(findPendingCheckIn([older, newer], [], now)?.id).toBe('new')
    expect(findPendingCheckIn([older, newer], [answer('new')], now)?.id).toBe('old')
  })

  it('stops asking after two weeks', () => {
    const s = decided('s1', '2026-11-10T19:00:00Z')
    const edge = new Date('2026-11-24T12:00:00Z') // exactly 14 days later
    const past = new Date('2026-11-25T12:00:00Z')
    expect(CHECK_IN_WINDOW_DAYS).toBe(14)
    expect(findPendingCheckIn([s], [], edge)?.id).toBe('s1')
    expect(findPendingCheckIn([s], [], past)).toBeNull()
  })
})
