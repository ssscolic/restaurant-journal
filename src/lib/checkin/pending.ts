import type { CheckIn } from '@/domain/types'
import type { DecisionSession } from '@/lib/decision/types'
import { localDayNumber, localParts } from '@/lib/time'

/** The morning prompt appears from this hour (Belgrade time) on the day after the meal. */
export const CHECK_IN_FROM_HOUR = 6

/** After this many days we stop asking about a meal nobody answered. */
export const CHECK_IN_WINDOW_DAYS = 14

/**
 * "The morning after": from 06:00 the day after the decision, and from any
 * time the day after that. A meal decided on Tuesday evening is asked about
 * on Wednesday morning.
 */
export function checkInDue(decidedAt: string, now: Date): boolean {
  const days = localDayNumber(now) - localDayNumber(new Date(decidedAt))
  if (days >= 2) return true
  return days === 1 && localParts(now).hour >= CHECK_IN_FROM_HOUR
}

/**
 * The meal to ask about right now: the most recent decided session that is
 * due, still inside the window and has no check-in (an answer or a skip).
 */
export function findPendingCheckIn(
  sessions: DecisionSession[],
  checkIns: CheckIn[],
  now: Date,
): DecisionSession | null {
  const answered = new Set(checkIns.map((c) => c.sessionId))
  const candidates = sessions
    .filter(
      (s) =>
        s.status === 'decided' &&
        s.decidedAt !== null &&
        s.decidedRestaurantId !== null &&
        !answered.has(s.id) &&
        checkInDue(s.decidedAt, now) &&
        localDayNumber(now) - localDayNumber(new Date(s.decidedAt)) <= CHECK_IN_WINDOW_DAYS,
    )
    .sort((a, b) => (b.decidedAt ?? '').localeCompare(a.decidedAt ?? ''))
  return candidates[0] ?? null
}
