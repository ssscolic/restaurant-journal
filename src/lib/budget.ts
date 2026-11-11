import { typicalSpendRsd } from '@/config/budget'
import type { CheckIn, Restaurant } from '@/domain/types'
import { daysInMonth, localMonthKey, localParts } from '@/lib/time'

export interface BudgetStatus {
  budget: number
  spent: number
  /** Never negative. */
  left: number
  /** How far past the budget, 0 when within it. */
  above: number
  /** Roughly what each remaining weekly outing can cost. 0 when nothing is left. */
  perOuting: number
}

/** Everything the couple said they spent in a month (YYYY-MM), by the date of the meal. */
export function spentInMonth(checkIns: CheckIn[], monthKey: string): number {
  return checkIns
    .filter((c) => c.verdict !== null && c.visitedOn.startsWith(monthKey))
    .reduce((sum, c) => sum + (c.amountSpent ?? 0), 0)
}

/**
 * Where the month stands. Null when no budget is set. Outings are assumed
 * weekly (the app's rhythm), counting the current week.
 */
export function budgetStatus(
  budget: number | null,
  checkIns: CheckIn[],
  now: Date,
): BudgetStatus | null {
  if (budget === null || budget <= 0) return null
  const spent = spentInMonth(checkIns, localMonthKey(now))
  const left = Math.max(0, budget - spent)

  const p = localParts(now)
  const daysLeft = daysInMonth(p.year, p.month) - p.day + 1
  const outingsLeft = Math.max(1, Math.ceil(daysLeft / 7))

  return {
    budget,
    spent,
    left,
    above: Math.max(0, spent - budget),
    perOuting: left / outingsLeft,
  }
}

/**
 * A small score bonus for places whose typical cost fits what's left per
 * outing. It only nudges the order: it never hides a place or adds a warning.
 */
export function budgetBoost(status: BudgetStatus | null): ((r: Restaurant) => number) | undefined {
  if (!status) return undefined
  return (r) => (r.priceLevel !== null && typicalSpendRsd[r.priceLevel] <= status.perOuting ? 1 : 0)
}
