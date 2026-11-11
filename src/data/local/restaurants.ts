import type {
  NewRestaurant,
  Restaurant,
  RestaurantFilters,
} from '@/domain/types'
import type { RestaurantProvider, RestaurantStore } from '../ports'
import { loadSeedRestaurants } from '../seed'
import { newId, slugify } from '@/lib/utils'
import { readJson, writeJson } from './storage'

const KEY = 'user_restaurants'

/** Case- and diacritic-insensitive text for matching ("Cubura" finds "Čubura"). */
function fold(s: string): string {
  return slugify(s).replaceAll('-', ' ')
}

function matches(r: Restaurant, f?: RestaurantFilters): boolean {
  if (!f) return true
  if (f.neighborhoods?.length && !f.neighborhoods.includes(r.neighborhood)) return false
  if (f.cuisines?.length && !f.cuisines.includes(r.cuisine)) return false
  // Places with an unknown price stay visible: we'd rather over-include than hide a new opening.
  if (f.priceLevels?.length && r.priceLevel !== null && !f.priceLevels.includes(r.priceLevel))
    return false
  if (f.tags?.length && !f.tags.some((t) => r.tags.includes(t))) return false
  return true
}

/**
 * Curated seed list plus anything couples added by hand, both held in the
 * browser for now. Implements the same interfaces a Supabase or Google Places
 * provider will.
 */
export class LocalRestaurantProvider implements RestaurantProvider, RestaurantStore {
  private seed = loadSeedRestaurants()

  private userAdded(): Restaurant[] {
    return readJson<Restaurant[]>(KEY, [])
  }

  private everything(): Restaurant[] {
    return [...this.seed, ...this.userAdded()]
  }

  async list(filters?: RestaurantFilters): Promise<Restaurant[]> {
    return this.everything().filter((r) => matches(r, filters))
  }

  async search(query: string, filters?: RestaurantFilters): Promise<Restaurant[]> {
    const q = fold(query)
    if (!q) return this.list(filters)
    return this.everything().filter(
      (r) =>
        matches(r, filters) &&
        [r.name, r.neighborhood, r.cuisine, ...r.tags].some((field) => fold(field).includes(q)),
    )
  }

  async getById(id: string): Promise<Restaurant | null> {
    return this.everything().find((r) => r.id === id) ?? null
  }

  async create(input: NewRestaurant, coupleId: string): Promise<Restaurant> {
    const existing = this.userAdded()
    const taken = new Set(this.everything().map((r) => r.slug))
    const base = slugify(input.name) || 'restaurant'
    let slug = base
    for (let n = 2; taken.has(slug); n += 1) slug = `${base}-${n}`

    const restaurant: Restaurant = {
      id: newId('rest'),
      slug,
      source: 'user',
      createdByCoupleId: coupleId,
      name: input.name.trim(),
      neighborhood: input.neighborhood?.trim() ?? '',
      cuisine: input.cuisine?.trim() ?? '',
      priceLevel: input.priceLevel ?? null,
      tags: input.tags ?? [],
      address: input.address?.trim() ?? '',
      lat: null,
      lng: null,
      mapsUrl: input.mapsUrl ?? null,
      instagramUrl: input.instagramUrl ?? null,
    }
    writeJson(KEY, [...existing, restaurant])
    return restaurant
  }
}
