import type {
  Actor,
  CheckIn,
  Couple,
  Guide,
  NewRestaurant,
  PriceLevel,
  Restaurant,
  Verdict,
  WishlistItem,
} from '@/domain/types'
import type { Database } from './database.types'

type Tables = Database['public']['Tables']
export type CoupleRow = Tables['couples']['Row']
export type PartnerRow = Tables['partners']['Row']
export type RestaurantRow = Tables['restaurants']['Row']
export type WishlistRow = Tables['wishlist_items']['Row']
export type CheckInRow = Tables['check_ins']['Row']
export type GuideRow = Tables['guides']['Row']

/** A couple with its partner row embedded, as `select('*, partners(*)')` returns it. */
export type CoupleWithPartner = CoupleRow & { partners: PartnerRow | PartnerRow[] | null }

/** Postgres timestamps come back as "2026-11-18T21:58:50.532+00:00"; the app uses ISO "…Z". */
export const iso = (timestamp: string): string => new Date(timestamp).toISOString()

function actorOf(value: string): Actor {
  if (value === 'owner' || value === 'partner') return value
  throw new Error(`Unexpected actor "${value}" in the database`)
}

function verdictOf(value: string | null): Verdict | null {
  if (value === null || value === 'yes' || value === 'occasion' || value === 'no') return value
  throw new Error(`Unexpected verdict "${value}" in the database`)
}

function priceOf(value: number | null): PriceLevel | null {
  if (value === null || value === 1 || value === 2 || value === 3) return value
  throw new Error(`Unexpected price level ${value} in the database`)
}

export function toCouple(row: CoupleWithPartner): Couple {
  const partner = Array.isArray(row.partners) ? row.partners[0] : row.partners
  if (!partner) throw new Error('A couple without a partner row: the database is inconsistent')
  return {
    id: row.id,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    partner: { id: partner.id, displayName: partner.display_name },
    monthlyBudget: row.monthly_budget,
    currency: 'RSD',
    createdAt: iso(row.created_at),
  }
}

export function toRestaurant(row: RestaurantRow): Restaurant {
  return {
    id: row.id,
    slug: row.slug,
    source: row.source === 'seed' ? 'seed' : 'user',
    createdByCoupleId: row.created_by_couple,
    name: row.name,
    neighborhood: row.neighborhood,
    cuisine: row.cuisine,
    priceLevel: priceOf(row.price_level),
    tags: row.tags,
    address: row.address,
    lat: row.lat,
    lng: row.lng,
    mapsUrl: row.maps_url,
    instagramUrl: row.instagram_url,
  }
}

export function restaurantInsert(
  input: NewRestaurant,
  ids: { id: string; slug: string; coupleId: string },
): Database['public']['Tables']['restaurants']['Insert'] {
  return {
    id: ids.id,
    slug: ids.slug,
    source: 'user',
    created_by_couple: ids.coupleId,
    name: input.name.trim(),
    neighborhood: input.neighborhood?.trim() ?? '',
    cuisine: input.cuisine?.trim() ?? '',
    price_level: input.priceLevel ?? null,
    tags: input.tags ?? [],
    address: input.address?.trim() ?? '',
    maps_url: input.mapsUrl ?? null,
    instagram_url: input.instagramUrl ?? null,
  }
}

export function toWishlistItem(row: WishlistRow): WishlistItem {
  return {
    id: row.id,
    coupleId: row.couple_id,
    restaurantId: row.restaurant_id,
    note: row.note,
    sourceUrl: row.source_url,
    addedBy: actorOf(row.added_by),
    createdAt: iso(row.created_at),
  }
}

export function toCheckIn(row: CheckInRow): CheckIn {
  return {
    id: row.id,
    coupleId: row.couple_id,
    sessionId: row.session_id,
    restaurantId: row.restaurant_id,
    verdict: verdictOf(row.verdict),
    dishNotes: row.dish_notes,
    amountSpent: row.amount_spent,
    occasionTags: row.occasion_tags,
    visitedOn: row.visited_on,
    by: actorOf(row.actor),
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  }
}

export function toGuide(row: GuideRow): Guide {
  return {
    coupleId: row.couple_id,
    slug: row.slug,
    title: row.title,
    isPublic: row.is_public,
    showDishNotes: row.show_dish_notes,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  }
}
