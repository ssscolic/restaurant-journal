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
  /** Null when unknown (e.g. a place saved from a link). */
  priceLevel: PriceLevel | null
  tags: string[]
  address: string
  lat: number | null
  lng: number | null
  mapsUrl: string | null
  instagramUrl: string | null
}

export interface NewRestaurant {
  name: string
  neighborhood?: string
  cuisine?: string
  priceLevel?: PriceLevel | null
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

/** Who is acting: the account owner, or the partner using their personal link. */
export type Actor = 'owner' | 'partner'

export interface WishlistItem {
  id: string
  coupleId: string
  restaurantId: string
  /** Short free-text note ("saw on @someaccount, known for the burek"). */
  note: string
  /** The Instagram / Google Maps / other link the place was saved from. */
  sourceUrl: string | null
  addedBy: Actor
  createdAt: string
}

export interface NewWishlistItem {
  coupleId: string
  restaurantId: string
  note?: string
  sourceUrl?: string | null
  addedBy: Actor
}

/** "Would you go back?" */
export type Verdict = 'yes' | 'occasion' | 'no'

/**
 * The couple's answer after a meal. One per decided session. A null verdict
 * means "we didn't go": it is kept so we stop asking, but it doesn't count as a visit.
 */
export interface CheckIn {
  id: string
  coupleId: string
  sessionId: string
  restaurantId: string
  verdict: Verdict | null
  /** "Get the lamb neck, skip dessert". */
  dishNotes: string
  /** Approximate spend for the couple, in RSD. Feeds the monthly budget total. */
  amountSpent: number | null
  /** Ids from config/occasions.ts. Used to group the shareable guide. */
  occasionTags: string[]
  /** The Belgrade date of the meal (YYYY-MM-DD): decides which month the spend counts in. */
  visitedOn: string
  by: Actor
  createdAt: string
  updatedAt: string
}

export interface NewCheckIn {
  coupleId: string
  sessionId: string
  restaurantId: string
  verdict: Verdict | null
  visitedOn: string
  by: Actor
  dishNotes?: string
  amountSpent?: number | null
  occasionTags?: string[]
}

export type CheckInPatch = Partial<
  Pick<CheckIn, 'verdict' | 'dishNotes' | 'amountSpent' | 'occasionTags'>
>

/** The couple's shareable city guide settings. One per couple. */
export interface Guide {
  coupleId: string
  /** Random and unguessable. Part of the public link: /g/<slug>. */
  slug: string
  /** Null shows the default title ("My Belgrade") in the viewer's language. */
  title: string | null
  /** Nobody can open the public page until the owner turns sharing on. */
  isPublic: boolean
  /** Show notes like "get the lamb neck". Amounts spent are never shown. */
  showDishNotes: boolean
  createdAt: string
  updatedAt: string
}

export type GuidePatch = Partial<Pick<Guide, 'title' | 'isPublic' | 'showDishNotes'>>

/** A place as the public sees it. Contains nothing private: no ids, dates, amounts or names. */
export interface PublicGuidePlace {
  /** The restaurant's public slug (not an internal id). */
  slug: string
  name: string
  neighborhood: string
  cuisine: string
  priceLevel: PriceLevel | null
  /** Null when tips are turned off or there are none. */
  dishNotes: string | null
  mapsUrl: string
  instagramUrl: string | null
}

/** "more" holds favorites that have no occasion tag. */
export type GuideGroupId = 'parents' | 'impressive' | 'cheap-late' | 'worth-the-wait' | 'more'

export interface PublicGuideGroup {
  id: GuideGroupId
  places: PublicGuidePlace[]
}

/** Everything the public page shows. This is the whole privacy boundary. */
export interface PublicGuide {
  title: string | null
  groups: PublicGuideGroup[]
  /** Distinct places (a place under two occasions counts once). */
  placeCount: number
  showsDishNotes: boolean
}

/** What the partner's link reveals: just enough to show and edit the shared list. */
export interface PartnerContext {
  coupleId: string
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
