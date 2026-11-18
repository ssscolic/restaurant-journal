import type {
  NewRestaurant,
  Restaurant,
  RestaurantFilters,
} from '@/domain/types'
import type { RestaurantProvider, RestaurantStore } from '../ports'
import { loadSeedRestaurants } from '../seed'
import { newId, slugify } from '@/lib/utils'
import { matchesRestaurantFilters, searchRestaurants } from '../restaurantSearch'
import { readJson, writeJson } from './storage'

const KEY = 'user_restaurants'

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
    return this.everything().filter((r) => matchesRestaurantFilters(r, filters))
  }

  async search(query: string, filters?: RestaurantFilters): Promise<Restaurant[]> {
    return searchRestaurants(this.everything(), query, filters)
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
