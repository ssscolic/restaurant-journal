import type { NewRestaurant, Restaurant, RestaurantFilters } from '@/domain/types'
import { newId, slugify } from '@/lib/utils'
import { BackendError, unwrap } from '../errors'
import type { RestaurantProvider, RestaurantStore } from '../ports'
import { matchesRestaurantFilters, searchRestaurants } from '../restaurantSearch'
import type { Client } from './client'
import { restaurantInsert, toRestaurant } from './mappers'

/**
 * The curated list plus this couple's own additions (the database only returns those two
 * groups). The whole list is fetched once and searched in the browser: it is a few
 * hundred rows at most, which is simpler and faster than a request per keystroke. If the
 * curated list ever grows past the API's 1,000-row page, move search to the server.
 */
export class SupabaseRestaurantRepository implements RestaurantProvider, RestaurantStore {
  private client: Client
  private cache: Restaurant[] | null = null
  private loading: Promise<Restaurant[]> | null = null

  constructor(client: Client) {
    this.client = client
  }

  /** Forget what was loaded (when a different person signs in). */
  reset(): void {
    this.cache = null
    this.loading = null
  }

  private all(): Promise<Restaurant[]> {
    if (this.cache) return Promise.resolve(this.cache)
    this.loading ??= (async () => {
      try {
        const rows = unwrap(await this.client.from('restaurants').select('*').order('name'))
        this.cache = rows.map(toRestaurant)
        return this.cache
      } finally {
        this.loading = null
      }
    })()
    return this.loading
  }

  async list(filters?: RestaurantFilters): Promise<Restaurant[]> {
    return (await this.all()).filter((r) => matchesRestaurantFilters(r, filters))
  }

  async search(query: string, filters?: RestaurantFilters): Promise<Restaurant[]> {
    return searchRestaurants(await this.all(), query, filters)
  }

  async getById(id: string): Promise<Restaurant | null> {
    return (await this.all()).find((r) => r.id === id) ?? null
  }

  async create(input: NewRestaurant, coupleId: string): Promise<Restaurant> {
    const all = await this.all()
    const taken = new Set(all.filter((r) => r.createdByCoupleId === coupleId).map((r) => r.slug))
    const base = slugify(input.name) || 'restaurant'
    let slug = base
    for (let n = 2; taken.has(slug); n += 1) slug = `${base}-${n}`

    const insert = (candidate: string) =>
      this.client
        .from('restaurants')
        .insert(restaurantInsert(input, { id: newId('rest'), slug: candidate, coupleId }))
        .select('*')
        .single()

    let result = await insert(slug)
    if (result.error?.code === '23505') {
      // Another tab added the same name a moment ago: use a random suffix once.
      result = await insert(`${base}-${Math.random().toString(36).slice(2, 6)}`)
    }
    if (result.error) throw new BackendError(result.error.message, result.error.code)

    const created = toRestaurant(result.data)
    this.cache = [...all, created].sort((a, b) => a.name.localeCompare(b.name))
    return created
  }
}
