import type { CheckIn } from '@/domain/types'

/** What past check-ins tell us about where to go next. */
export interface PlaceHistory {
  /** Said "yes" or "for the right occasion": ranked higher. */
  goBackIds: Set<string>
  /** Been there (any answer except "we didn't go"). */
  visitedIds: Set<string>
  /** Said "no": not offered again. */
  excludeIds: Set<string>
}

/**
 * Reads the log. If a place has several check-ins the most recent answer wins,
 * so changing your mind ("no" -> "yes") takes effect straight away.
 */
export function placeHistory(checkIns: CheckIn[]): PlaceHistory {
  const latest = new Map<string, CheckIn>()
  for (const c of checkIns) {
    if (c.verdict === null) continue
    const seen = latest.get(c.restaurantId)
    if (!seen || c.visitedOn > seen.visitedOn || (c.visitedOn === seen.visitedOn && c.createdAt > seen.createdAt)) {
      latest.set(c.restaurantId, c)
    }
  }
  const history: PlaceHistory = { goBackIds: new Set(), visitedIds: new Set(), excludeIds: new Set() }
  for (const [id, c] of latest) {
    history.visitedIds.add(id)
    if (c.verdict === 'no') history.excludeIds.add(id)
    else history.goBackIds.add(id)
  }
  return history
}
