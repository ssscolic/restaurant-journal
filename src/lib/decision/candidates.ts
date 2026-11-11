import { decision } from '@/config/decision'
import type { Restaurant } from '@/domain/types'
import { haversineKm } from '@/lib/geo'
import type { SessionFilters } from './types'

export interface CandidateInput {
  /** Everything we could offer: the curated list plus places couples added. */
  restaurants: Restaurant[]
  /** Places on the couple's want-to-try list. */
  wishlistIds: ReadonlySet<string>
  /** Places they've marked "would go back" (yes, or for the right occasion). */
  goBackIds: ReadonlySet<string>
  /** Every place they've been to, for the "something new" mood. */
  visitedIds: ReadonlySet<string>
  /** Places they said "no" to: never offered again. */
  excludeIds?: ReadonlySet<string>
  filters: SessionFilters
  /** Makes the order of equally good places stable for one session but different between sessions. */
  seed: string
  limit?: number
  /** Extra score for places that fit what's left of the monthly budget. Never excludes anything. */
  budgetBoost?: (r: Restaurant) => number
}

/** Small deterministic hash (FNV-1a) used only to shuffle ties. */
function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** The hard filters: price, area, cuisine, mood and distance. */
export function matchesFilters(
  r: Restaurant,
  f: SessionFilters,
  visitedIds: ReadonlySet<string> = new Set(),
): boolean {
  // Unknown price or location never excludes a place: a new opening shouldn't vanish.
  if (f.priceLevels.length && r.priceLevel !== null && !f.priceLevels.includes(r.priceLevel)) {
    return false
  }
  if (f.neighborhoods.length && !f.neighborhoods.includes(r.neighborhood)) return false
  if (f.cuisines.length && !f.cuisines.includes(r.cuisine)) return false
  if (f.mood === 'light' && !r.tags.includes('light')) return false
  if (f.mood === 'hearty' && !r.tags.includes('hearty')) return false
  if (f.mood === 'new' && visitedIds.has(r.id)) return false
  if (f.maxKm !== null && f.origin && r.lat !== null && r.lng !== null) {
    if (haversineKm(f.origin, { lat: r.lat, lng: r.lng }) > f.maxKm) return false
  }
  return true
}

/** Every place that passes the filters and hasn't been ruled out. Used for the live match count too. */
export function eligiblePlaces(
  restaurants: Restaurant[],
  filters: SessionFilters,
  visitedIds: ReadonlySet<string> = new Set(),
  excludeIds: ReadonlySet<string> = new Set(),
): Restaurant[] {
  return restaurants.filter((r) => !excludeIds.has(r.id) && matchesFilters(r, filters, visitedIds))
}

/**
 * The places a session offers. Candidates come from the couple's want-to-try
 * list, their past "would go back" places and the curated database; places
 * from the first two rank higher, then everything is cut to `limit`.
 */
export function buildCandidates(input: CandidateInput): Restaurant[] {
  const { filters, wishlistIds, goBackIds, visitedIds, seed } = input
  const limit = input.limit ?? decision.candidateLimit

  const scored = eligiblePlaces(input.restaurants, filters, visitedIds, input.excludeIds).map((r) => {
    let score = 0
    if (wishlistIds.has(r.id)) score += 3
    if (goBackIds.has(r.id) && filters.mood !== 'new') score += 2
    if (filters.mood === 'new' && r.tags.includes('new')) score += 2
    score += input.budgetBoost?.(r) ?? 0
    return { r, score, tie: hash(`${seed}:${r.id}`) }
  })

  scored.sort((a, b) => b.score - a.score || a.tie - b.tie)
  return scored.slice(0, limit).map((x) => x.r)
}
