import type { Restaurant, RestaurantFilters } from '@/domain/types'
import { slugify } from '@/lib/utils'

/** Case- and diacritic-insensitive text for matching ("Cubura" finds "Čubura"). */
export function fold(s: string): string {
  return slugify(s).replaceAll('-', ' ')
}

/** Whether a restaurant passes the list filters. */
export function matchesRestaurantFilters(r: Restaurant, f?: RestaurantFilters): boolean {
  if (!f) return true
  if (f.neighborhoods?.length && !f.neighborhoods.includes(r.neighborhood)) return false
  if (f.cuisines?.length && !f.cuisines.includes(r.cuisine)) return false
  // Places with an unknown price stay visible: we'd rather over-include than hide a new opening.
  if (f.priceLevels?.length && r.priceLevel !== null && !f.priceLevels.includes(r.priceLevel))
    return false
  if (f.tags?.length && !f.tags.some((t) => r.tags.includes(t))) return false
  return true
}

/** Free-text search over name, area, cuisine and tags, within the filters. An empty query matches all. */
export function searchRestaurants(
  all: Restaurant[],
  query: string,
  filters?: RestaurantFilters,
): Restaurant[] {
  const q = fold(query)
  return all.filter(
    (r) =>
      matchesRestaurantFilters(r, filters) &&
      (!q || [r.name, r.neighborhood, r.cuisine, ...r.tags].some((field) => fold(field).includes(q))),
  )
}
