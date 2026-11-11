import { describe, expect, it } from 'vitest'
import type { AppEvent, AppEventName } from '@/domain/types'
import { computeMetrics } from './metrics'

const NOW = new Date('2026-11-11T12:00:00Z') // Wednesday; this week starts Mon 2026-11-09

function ev(
  name: AppEventName,
  at: string,
  couple: string | null = 'c1',
  extra: { sessionId?: string; actor?: AppEvent['actor'] } = {},
): AppEvent {
  return {
    name,
    coupleId: couple,
    actor: extra.actor ?? 'owner',
    props: extra.sessionId ? { sessionId: extra.sessionId } : {},
    createdAt: at,
  }
}

const thisWeek = (m: ReturnType<typeof computeMetrics>) => m.weeks[0]!

describe('weeks', () => {
  it('returns the last N weeks, newest first, including quiet ones', () => {
    const m = computeMetrics([], NOW, 4)
    expect(m.weeks.map((w) => w.weekStart)).toEqual(['2026-11-09', '2026-11-02', '2026-10-26', '2026-10-19'])
    expect(m.weeks.every((w) => w.activeCouples === 0 && w.decisionRatePct === null)).toBe(true)
    expect(m.medianSecondsToDecision).toBeNull()
    expect(m.decidedWithin60sPct).toBeNull()
  })

  it('assigns events to Monday-to-Sunday weeks in Belgrade time', () => {
    const m = computeMetrics(
      [
        ev('check_in_completed', '2026-11-08T22:59:00Z', 'c1'), // Sun 23:59 local -> previous week
        ev('check_in_completed', '2026-11-08T23:00:00Z', 'c1'), // Mon 00:00 local -> this week
      ],
      NOW,
      2,
    )
    expect(m.weeks[0]?.checkIns).toBe(1)
    expect(m.weeks[1]?.checkIns).toBe(1)
  })
})

describe('weekly active couples', () => {
  it('counts each couple once per week, however much they did', () => {
    const m = computeMetrics(
      [
        ev('session_started', '2026-11-09T18:00:00Z', 'c1', { sessionId: 's1' }),
        ev('check_in_completed', '2026-11-10T08:00:00Z', 'c1'),
        ev('guide_shared', '2026-11-10T09:00:00Z', 'c1'),
        ev('session_started', '2026-11-10T18:00:00Z', 'c2', { sessionId: 's2' }),
      ],
      NOW,
    )
    expect(thisWeek(m).activeCouples).toBe(2)
  })

  it('counts the partner as part of the couple, but never visitors', () => {
    const m = computeMetrics(
      [
        ev('partner_joined', '2026-11-10T18:00:00Z', 'c1', { actor: 'partner', sessionId: 's1' }),
        ev('guide_viewed', '2026-11-10T19:00:00Z', 'c2', { actor: 'visitor' }),
      ],
      NOW,
    )
    expect(thisWeek(m).activeCouples).toBe(1)
    expect(thisWeek(m).guideViews).toBe(1)
  })

  it('counts a couple again in each week they are active', () => {
    const m = computeMetrics(
      [ev('session_started', '2026-11-03T18:00:00Z', 'c1', { sessionId: 'a' }), ev('session_started', '2026-11-10T18:00:00Z', 'c1', { sessionId: 'b' })],
      NOW,
      2,
    )
    expect(m.weeks.map((w) => w.activeCouples)).toEqual([1, 1])
  })

  it('ignores events with no couple', () => {
    expect(thisWeek(computeMetrics([ev('guide_shared', '2026-11-10T09:00:00Z', null)], NOW)).activeCouples).toBe(0)
  })
})

describe('decision rate', () => {
  it('is decided sessions over started sessions', () => {
    const m = computeMetrics(
      [
        ev('session_started', '2026-11-09T18:00:00Z', 'c1', { sessionId: 's1' }),
        ev('session_decided', '2026-11-09T18:00:40Z', 'c1', { sessionId: 's1' }),
        ev('session_started', '2026-11-10T18:00:00Z', 'c1', { sessionId: 's2' }),
        ev('session_started', '2026-11-10T19:00:00Z', 'c2', { sessionId: 's3' }),
        ev('session_decided', '2026-11-10T19:01:00Z', 'c2', { sessionId: 's3' }),
        ev('session_started', '2026-11-11T09:00:00Z', 'c2', { sessionId: 's4' }),
      ],
      NOW,
    )
    expect(thisWeek(m)).toMatchObject({ sessionsStarted: 4, sessionsDecided: 2, decisionRatePct: 50 })
  })

  it('credits a session to the week it started, even if decided later', () => {
    const m = computeMetrics(
      [
        ev('session_started', '2026-11-08T21:00:00Z', 'c1', { sessionId: 's1' }), // Sun 22:00 local, last week
        ev('session_decided', '2026-11-09T05:00:00Z', 'c1', { sessionId: 's1' }), // next week
      ],
      NOW,
      2,
    )
    expect(m.weeks[1]).toMatchObject({ sessionsStarted: 1, sessionsDecided: 1, decisionRatePct: 100 })
    expect(m.weeks[0]).toMatchObject({ sessionsStarted: 0, sessionsDecided: 0, decisionRatePct: null })
  })

  it('rounds to one decimal and counts a repeated decision once', () => {
    const events = [
      ...['a', 'b', 'c'].map((id) => ev('session_started', '2026-11-10T18:00:00Z', 'c1', { sessionId: id })),
      ev('session_decided', '2026-11-10T18:01:00Z', 'c1', { sessionId: 'a' }),
      ev('session_decided', '2026-11-10T18:02:00Z', 'c1', { sessionId: 'a' }),
    ]
    expect(thisWeek(computeMetrics(events, NOW)).decisionRatePct).toBe(33.3)
    expect(thisWeek(computeMetrics(events, NOW)).sessionsDecided).toBe(1)
  })

  it('ignores a decision for a session that never started (malformed data)', () => {
    const m = computeMetrics([ev('session_decided', '2026-11-10T18:00:00Z', 'c1', { sessionId: 'ghost' })], NOW)
    expect(thisWeek(m)).toMatchObject({ sessionsStarted: 0, sessionsDecided: 0 })
  })

  it('ignores events without a usable session id or timestamp', () => {
    const bad: AppEvent[] = [
      ev('session_started', '2026-11-10T18:00:00Z', 'c1'), // no sessionId
      { ...ev('session_started', 'not-a-date', 'c1', { sessionId: 'x' }) },
    ]
    expect(thisWeek(computeMetrics(bad, NOW)).sessionsStarted).toBe(0)
  })
})

describe('funnel steps', () => {
  it('counts partner joins and overlaps among the sessions started that week', () => {
    const m = computeMetrics(
      [
        ev('session_started', '2026-11-10T18:00:00Z', 'c1', { sessionId: 's1' }),
        ev('partner_joined', '2026-11-10T18:00:10Z', 'c1', { sessionId: 's1', actor: 'partner' }),
        ev('overlap_found', '2026-11-10T18:00:30Z', 'c1', { sessionId: 's1' }),
        ev('session_started', '2026-11-10T19:00:00Z', 'c1', { sessionId: 's2' }),
        ev('partner_joined', '2026-11-10T19:00:10Z', 'c1', { sessionId: 's2', actor: 'partner' }),
        ev('partner_joined', '2026-11-10T19:00:20Z', 'c1', { sessionId: 's2', actor: 'partner' }), // duplicate
      ],
      NOW,
    )
    expect(thisWeek(m)).toMatchObject({ sessionsStarted: 2, partnerJoined: 2, overlapFound: 1 })
  })

  it('counts check-ins, guide shares and views in the week they happened', () => {
    const m = computeMetrics(
      [
        ev('check_in_completed', '2026-11-10T08:00:00Z'),
        ev('check_in_completed', '2026-11-11T08:00:00Z'),
        ev('guide_shared', '2026-11-11T09:00:00Z'),
        ev('guide_viewed', '2026-11-11T10:00:00Z', 'c1', { actor: 'visitor' }),
        ev('guide_viewed', '2026-11-11T10:05:00Z', 'c1', { actor: 'visitor' }),
      ],
      NOW,
    )
    expect(thisWeek(m)).toMatchObject({ checkIns: 2, guideShared: 1, guideViews: 2 })
  })
})

describe('time to decision', () => {
  const session = (id: string, startAt: string, secondsToDecide: number | null): AppEvent[] => [
    ev('session_started', startAt, 'c1', { sessionId: id }),
    ...(secondsToDecide === null
      ? []
      : [ev('session_decided', new Date(Date.parse(startAt) + secondsToDecide * 1000).toISOString(), 'c1', { sessionId: id })]),
  ]

  it('reports the median and the share decided within a minute', () => {
    const m = computeMetrics(
      [
        ...session('a', '2026-11-10T18:00:00Z', 30),
        ...session('b', '2026-11-10T19:00:00Z', 60),
        ...session('c', '2026-11-10T20:00:00Z', 300),
        ...session('d', '2026-11-10T21:00:00Z', null), // undecided: not in the timing
      ],
      NOW,
    )
    expect(m.medianSecondsToDecision).toBe(60)
    expect(m.decidedWithin60sPct).toBe(66.7)
  })

  it('averages the two middle values for an even number of sessions', () => {
    const m = computeMetrics([...session('a', '2026-11-10T18:00:00Z', 20), ...session('b', '2026-11-10T19:00:00Z', 100)], NOW)
    expect(m.medianSecondsToDecision).toBe(60)
  })

  it('never reports a negative time', () => {
    const m = computeMetrics(
      [
        ev('session_decided', '2026-11-10T17:59:00Z', 'c1', { sessionId: 'a' }),
        ev('session_started', '2026-11-10T18:00:00Z', 'c1', { sessionId: 'a' }),
      ],
      NOW,
    )
    expect(m.medianSecondsToDecision).toBe(0)
  })
})
