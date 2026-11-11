import type {
  AppEvent,
  AuthProvider,
  Couple,
  NewCouple,
  NewRestaurant,
  NewWishlistItem,
  PartnerContext,
  Restaurant,
  RestaurantFilters,
  User,
  WishlistItem,
} from '@/domain/types'

/**
 * Ports: what the UI needs from "the backend". The app only talks to these
 * interfaces. Today they are implemented over localStorage (src/data/local);
 * the Supabase implementations will be written against the same interfaces.
 */

/** Read-only restaurant lookup. A Google Places provider could implement this later. */
export interface RestaurantProvider {
  list(filters?: RestaurantFilters): Promise<Restaurant[]>
  search(query: string, filters?: RestaurantFilters): Promise<Restaurant[]>
  getById(id: string): Promise<Restaurant | null>
}

/** Places a couple adds themselves when something is missing (new openings). */
export interface RestaurantStore {
  create(input: NewRestaurant, coupleId: string): Promise<Restaurant>
}

export interface AuthService {
  getUser(): Promise<User | null>
  /** Returns an unsubscribe function. */
  onChange(listener: (user: User | null) => void): () => void
  /**
   * Local mode signs in instantly. The Supabase version will send a magic
   * link instead and resolve once the email has been sent.
   */
  signInWithEmail(email: string): Promise<void>
  signInWithProvider(provider: AuthProvider): Promise<void>
  signOut(): Promise<void>
}

export interface CoupleRepository {
  getForOwner(ownerId: string): Promise<Couple | null>
  create(input: NewCouple): Promise<Couple>
  update(
    coupleId: string,
    patch: Partial<Pick<Couple, 'monthlyBudget' | 'ownerName'>> & { partnerName?: string },
  ): Promise<Couple>
}

/** The couple's shared want-to-try list. Adding the same restaurant twice is a no-op. */
export interface WishlistRepository {
  list(coupleId: string): Promise<WishlistItem[]>
  add(input: NewWishlistItem): Promise<WishlistItem>
  updateNote(itemId: string, note: string): Promise<WishlistItem>
  remove(itemId: string): Promise<void>
}

/**
 * How the partner gets in without an account. The owner shares a personal
 * link containing a token; opening it identifies the partner.
 * Local mode only resolves tokens created in the same browser; the Supabase
 * version validates the token server-side and sets an httpOnly cookie.
 */
export interface PartnerAccess {
  /** Returns the couple's invite token, creating it on first use. */
  getInviteToken(coupleId: string): Promise<string>
  /** Null when the token is unknown. */
  resolve(token: string): Promise<PartnerContext | null>
}

export interface EventTracker {
  track(event: Omit<AppEvent, 'createdAt'>): void
}

export interface Services {
  auth: AuthService
  couples: CoupleRepository
  restaurants: RestaurantProvider & RestaurantStore
  wishlist: WishlistRepository
  partners: PartnerAccess
  events: EventTracker
  /** Local mode only: wipes demo data. Absent on the real backend. */
  resetDemoData?: () => void
}
