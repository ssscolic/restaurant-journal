import { z } from 'zod'
import { slugify } from '@/lib/utils'
import type { Restaurant } from '@/domain/types'
import raw from './restaurants.seed.json'

const seedRowSchema = z.object({
  name: z.string().min(1),
  neighborhood: z.string().min(1),
  cuisine: z.string().min(1),
  price: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  tags: z.array(z.string()),
  address: z.string().min(1),
  lat: z.number().min(44).max(45.5),
  lng: z.number().min(19.5).max(21),
})

const seedFileSchema = z.object({
  note: z.string().optional(),
  restaurants: z.array(seedRowSchema).min(1),
})

/** Parses the seed file (throws with a clear message if the curated list is malformed). */
export function loadSeedRestaurants(input: unknown = raw): Restaurant[] {
  const parsed = seedFileSchema.parse(input)
  const seen = new Set<string>()
  return parsed.restaurants.map((row) => {
    const slug = slugify(row.name)
    if (seen.has(slug)) throw new Error(`Duplicate seed restaurant slug: ${slug}`)
    seen.add(slug)
    return {
      // Stable ids so wishlist entries survive a re-seed.
      id: `seed_${slug}`,
      slug,
      source: 'seed',
      createdByCoupleId: null,
      name: row.name,
      neighborhood: row.neighborhood,
      cuisine: row.cuisine,
      priceLevel: row.price,
      tags: row.tags,
      address: row.address,
      lat: row.lat,
      lng: row.lng,
      mapsUrl: null,
      instagramUrl: null,
    }
  })
}
