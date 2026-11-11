/**
 * Domain model. These shapes mirror the planned Supabase tables
 * (snake_case columns map 1:1 to these camelCase fields), so swapping the
 * local data layer for Supabase later does not touch the UI.
 */

export type Locale = 'en' | 'sr-Latn'

/** 1 = €, 2 = €€, 3 = €€€ */
export type PriceLevel = 1 | 2 | 3

export type RestaurantSource = 'seed' | 'user'

export interface Restaurant {
  id: string
  slug: string
  source: RestaurantSource
  /** Set when a couple added the place themselves. */
  createdByCoupleId: string | null
  name: string
  neighborhood: string
  cuisine: string
  priceLevel: PriceLevel
  tags: string[]
  address: string
  lat: number | null
  lng: number | null
  mapsUrl: string | null
  instagramUrl: string | null
}

export interface NewRestaurant {
  name: string
  neighborhood: string
  cuisine: string
  priceLevel: PriceLevel
  tags?: string[]
  address?: string
  mapsUrl?: string | null
  instagramUrl?: string | null
}

export interface RestaurantFilters {
  neighborhoods?: string[]
  cuisines?: string[]
  priceLevels?: PriceLevel[]
  tags?: string[]
}

export interface User {
  id: string
  email: string
  displayName: string
}

export type AuthProvider = 'google' | 'apple'

export interface Partner {
  id: string
  displayName: string
}

export interface Couple {
  id: string
  ownerId: string
  /** Owner's own display name, shown to the partner. */
  ownerName: string
  partner: Partner
  /** Optional monthly eating-out budget, in `currency`. */
  monthlyBudget: number | null
  currency: 'RSD'
  createdAt: string
}

export interface NewCouple {
  ownerId: string
  ownerName: string
  partnerName: string
}

export type AppEventName =
  | 'session_started'
  | 'partner_joined'
  | 'overlap_found'
  | 'session_decided'
  | 'check_in_completed'
  | 'guide_shared'
  | 'guide_viewed'

export interface AppEvent {
  name: AppEventName
  coupleId: string | null
  actor: 'owner' | 'partner' | 'visitor'
  props?: Record<string, string | number | boolean | null>
  createdAt: string
}
