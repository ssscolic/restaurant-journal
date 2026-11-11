import type { AppEvent } from '@/domain/types'
import { weekStart } from '@/lib/decision/week'

/**
 * How we measure whether couples actually use the app. Definitions (the SQL in
 * docs/analytics.sql must stay identical):
 *
 * - Weeks run Monday to Sunday in Belgrade time.
 * - A couple is ACTIVE in a week if the owner or the partner did anything that
 *   logged an event that week. Visitors (people opening a shared guide) never count.
 * - Session metrics are by the week the session STARTED. A session counts as
 *   decided if it was ever decided, even in a later week. The DECISION RATE is
 *   decided / started.
 * - Check-ins, guide shares and guide views are counted in the week they happened.
 */

export interface WeekMetrics {
  /** Monday of the week, YYYY-MM-DD. */
  weekStart: string
  activeCouples: number
  sessionsStarted: number
  /** Of the sessions started this week, how many ended in a decision. */
  sessionsDecided: number
  /** Percent, or null when no session was started. */
  decisionRatePct: number | null
  /** Of the sessions started this week, how many the partner joined. */
  partnerJoined: number
  /** Of the sessions started this week, how many found an overlap. */
  overlapFound: number
  checkIns: number
  guideShared: number
  guideViews: number
}

export interface MetricsSummary {
  /** Newest week first, including weeks with no activity. */
  weeks: WeekMetrics[]
  /** Across the sessions started in these weeks. Null when none were decided. */
  medianSecondsToDecision: number | null
  /** Percent of decided sessions decided within 60 seconds of starting. */
  decidedWithin60sPct: number | null
}

const DAY_MS = 86_400_000

const sessionIdOf = (e: AppEvent): string | null => {
  const id = e.props?.sessionId
  return typeof id === 'string' && id !== '' ? id : null
}

function median(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? (sorted[mid] as number) : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2
}

/** The last `weekCount` weeks ending with the one containing `now`, newest first. */
function lastWeeks(now: Date, weekCount: number): string[] {
  const current = weekStart(now)
  const base = Date.parse(`${current}T00:00:00Z`)
  return Array.from({ length: weekCount }, (_, i) => new Date(base - i * 7 * DAY_MS).toISOString().slice(0, 10))
}

export function computeMetrics(events: AppEvent[], now: Date, weekCount = 8): MetricsSummary {
  const weeks = lastWeeks(now, weekCount)
  const weekOf = (e: AppEvent) => weekStart(new Date(e.createdAt))

  // Per session: when it started, and the first time each later step happened.
  const started = new Map<string, { at: number; week: string }>()
  const first = { decided: new Map<string, number>(), joined: new Set<string>(), overlap: new Set<string>() }
  for (const e of events) {
    const id = sessionIdOf(e)
    if (!id) continue
    const at = Date.parse(e.createdAt)
    if (Number.isNaN(at)) continue
    if (e.name === 'session_started' && !started.has(id)) started.set(id, { at, week: weekOf(e) })
    if (e.name === 'session_decided' && (first.decided.get(id) ?? Infinity) > at) first.decided.set(id, at)
    if (e.name === 'partner_joined') first.joined.add(id)
    if (e.name === 'overlap_found') first.overlap.add(id)
  }

  const rows: WeekMetrics[] = weeks.map((week) => {
    const inWeek = events.filter((e) => !Number.isNaN(Date.parse(e.createdAt)) && weekOf(e) === week)
    const cohort = [...started].filter(([, s]) => s.week === week).map(([id]) => id)
    const decided = cohort.filter((id) => first.decided.has(id)).length

    return {
      weekStart: week,
      activeCouples: new Set(inWeek.filter((e) => e.actor !== 'visitor' && e.coupleId).map((e) => e.coupleId)).size,
      sessionsStarted: cohort.length,
      sessionsDecided: decided,
      decisionRatePct: cohort.length ? Math.round((decided / cohort.length) * 1000) / 10 : null,
      partnerJoined: cohort.filter((id) => first.joined.has(id)).length,
      overlapFound: cohort.filter((id) => first.overlap.has(id)).length,
      checkIns: inWeek.filter((e) => e.name === 'check_in_completed').length,
      guideShared: inWeek.filter((e) => e.name === 'guide_shared').length,
      guideViews: inWeek.filter((e) => e.name === 'guide_viewed').length,
    }
  })

  const windowWeeks = new Set(weeks)
  const seconds = [...started]
    .filter(([id, s]) => windowWeeks.has(s.week) && first.decided.has(id))
    .map(([id, s]) => Math.max(0, ((first.decided.get(id) as number) - s.at) / 1000))

  return {
    weeks: rows,
    medianSecondsToDecision: median(seconds),
    decidedWithin60sPct: seconds.length
      ? Math.round((seconds.filter((s) => s <= 60).length / seconds.length) * 1000) / 10
      : null,
  }
}
