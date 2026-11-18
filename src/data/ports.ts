import type {
  AppEvent,
  AuthProvider,
  CheckIn,
  CheckInPatch,
  Couple,
  Guide,
  GuidePatch,
  NewCheckIn,
  PublicGuide,
  NewCouple,
  NewRestaurant,
  NewWishlistItem,
  PartnerContext,
  Restaurant,
  RestaurantFilters,
  User,
  WishlistItem,
} from '@/domain/types'
import type {
  DecisionSession,
  Participant,
  SessionFilters,
  SessionView,
} from '@/lib/decision/types'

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

/**
 * 'signed_in': the account exists and the person is now signed in.
 * 'confirmation_required': the account was created but its email must be confirmed first
 * (only when the backend has email confirmation switched on).
 */
export type SignUpResult = 'signed_in' | 'confirmation_required'

/** Failures reject with an `AuthFailure` (see errors.ts) that the screen can explain. */
export interface AuthService {
  getUser(): Promise<User | null>
  /** Returns an unsubscribe function. */
  onChange(listener: (user: User | null) => void): () => void
  signUp(email: string, password: string): Promise<SignUpResult>
  signInWithPassword(email: string, password: string): Promise<void>
  /** Sends a reset link. Resolves the same way whether or not the address has an account. */
  requestPasswordReset(email: string): Promise<void>
  /** Sets a new password for the signed-in person (including someone who arrived from a reset link). */
  updatePassword(newPassword: string): Promise<void>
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

/**
 * Decision sessions. Every call is made *as* a participant and returns only
 * what that person may see (see `SessionView`): the other person's picks never
 * leave the repository. The Supabase version enforces the same on the server.
 * Rule violations reject with a `DecisionError`.
 */
export interface SessionRepository {
  /** Starts a session as the owner. Any session still open for the couple is cancelled. */
  create(input: {
    coupleId: string
    filters: SessionFilters
    candidateIds: string[]
  }): Promise<SessionView>
  getView(sessionId: string, viewer: Participant): Promise<SessionView | null>
  /** The couple's open session, if any. */
  getActive(coupleId: string, viewer: Participant): Promise<SessionView | null>
  submitPicks(sessionId: string, viewer: Participant, restaurantIds: string[]): Promise<SessionView>
  /** Either person says "let's go" to a matched place. */
  confirm(sessionId: string, viewer: Participant, restaurantId: string): Promise<SessionView>
  /** Random pick among tied best matches. */
  draw(sessionId: string, viewer: Participant): Promise<SessionView>
  chooseFallback(sessionId: string, viewer: Participant, restaurantId: string): Promise<SessionView>
  veto(sessionId: string, viewer: Participant, restaurantId: string): Promise<SessionView>
  cancel(sessionId: string, viewer: Participant): Promise<SessionView>
  /** Records that the partner opened the session. Counts once per session. */
  markPartnerJoined(sessionId: string, via: 'link' | 'device'): Promise<void>
  /** Every session the couple has had, newest first. Used by check-ins later. */
  listForCouple(coupleId: string): Promise<DecisionSession[]>
}

/**
 * The couple's log of meals: one check-in per decided session. Creating a
 * second one for the same session returns the first. Invalid values reject
 * with a ZodError.
 */
export interface CheckInRepository {
  /** Newest meal first. */
  listForCouple(coupleId: string): Promise<CheckIn[]>
  getBySession(sessionId: string): Promise<CheckIn | null>
  create(input: NewCheckIn): Promise<CheckIn>
  update(checkInId: string, patch: CheckInPatch): Promise<CheckIn>
}

/**
 * The shareable city guide. The public methods (`getPublicBySlug`,
 * `recordView`) must work for anyone with the link and no account, and must
 * return only the `PublicGuide` shape. The Supabase version should do this
 * through a server function that never exposes the underlying tables.
 */
export interface GuideRepository {
  /** The couple's guide settings, created (private) on first use. */
  getForCouple(coupleId: string): Promise<Guide>
  update(coupleId: string, patch: GuidePatch): Promise<Guide>
  /** Issues a new link; the old one stops working. */
  regenerateSlug(coupleId: string): Promise<Guide>
  /** What the guide would show, for the owner's preview. Works while sharing is off. */
  preview(coupleId: string): Promise<PublicGuide>
  /** Null unless sharing is on and the link is current. */
  getPublicBySlug(slug: string): Promise<PublicGuide | null>
  /** Counts a visit to the public page (analytics). No-op for unknown or private guides. */
  recordView(slug: string): Promise<void>
}

export interface EventTracker {
  track(event: Omit<AppEvent, 'createdAt'>): void
  /**
   * Every recorded event, oldest first, for the admin metrics page. Locally this
   * is only what this browser recorded; on Supabase it must be restricted to admins.
   */
  list(): Promise<AppEvent[]>
}

export interface Services {
  auth: AuthService
  couples: CoupleRepository
  restaurants: RestaurantProvider & RestaurantStore
  wishlist: WishlistRepository
  partners: PartnerAccess
  sessions: SessionRepository
  checkIns: CheckInRepository
  guides: GuideRepository
  events: EventTracker
  /** Local mode only: wipes demo data. Absent on the real backend. */
  resetDemoData?: () => void
  /** Local mode only: helpers for trying the app out. Absent on the real backend. */
  devTools?: {
    /** Moves the latest decided session a day and a half into the past so its check-in is due. */
    backdateLatestDecision: (coupleId: string) => Promise<boolean>
  }
}
