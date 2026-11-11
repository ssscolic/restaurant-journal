import type { PriceLevel } from '@/domain/types'

/**
 * What a dinner for two typically costs at each price level, in RSD.
 * Only used to gently favor places that fit what's left of the monthly
 * budget. Placeholder numbers: tune them to real Belgrade prices.
 */
export const typicalSpendRsd: Record<PriceLevel, number> = {
  1: 2000,
  2: 4500,
  3: 9000,
}

/** Largest amount accepted for one meal, to catch typos like an extra zero. */
export const maxMealSpendRsd = 1_000_000
