import type { Actor, PriceLevel } from '@/domain/types'

/** The two people in a decision session. Same identity as `Actor`. */
export type Participant = Actor

export type Mood = 'light' | 'hearty' | 'new'

export interface SessionFilters {
  /** Empty = any price. */
  priceLevels: PriceLevel[]
  /** Empty = anywhere. */
  neighborhoods: string[]
  /** Empty = any cuisine. */
  cuisines: string[]
  mood: Mood | null
  /** Needs `origin`. Places without coordinates are never excluded by distance. */
  maxKm: number | null
  origin: { lat: number; lng: number } | null
}

export const EMPTY_FILTERS: SessionFilters = {
  priceLevels: [],
  neighborhoods: [],
  cuisines: [],
  mood: null,
  maxKm: null,
  origin: null,
}

/**
 * picking  - each partner secretly chooses up to 3
 * revealed - both chose, and at least one place is on both lists
 * fallback - no overlap: one person's picks are offered, the other chooses
 * decided  - a place was chosen
 * ended    - closed without a decision (see `endedReason`)
 */
export type SessionStatus = 'picking' | 'revealed' | 'fallback' | 'decided' | 'ended'

export type EndedReason = 'no_options' | 'expired' | 'cancelled'

/** How the decision was reached. */
export type DecidedVia = 'overlap' | 'draw' | 'fallback'

export interface DecisionSession {
  id: string
  coupleId: string
  filters: SessionFilters
  /** The places offered, best first. Fixed when the session starts so both see the same set. */
  candidateIds: string[]
  status: SessionStatus
  createdAt: string
  /** null = that person hasn't locked in yet. Never sent to the other person. */
  picks: Record<Participant, string[] | null>
  /** Who offers their picks if there is no overlap. The other person chooses. */
  fallbackProposer: Participant
  /** Places struck by a veto in this session. */
  vetoedIds: string[]
  decidedRestaurantId: string | null
  decidedVia: DecidedVia | null
  decidedAt: string | null
  endedReason: EndedReason | null
  endedAt: string | null
  partnerJoinedAt: string | null
}

/** A used veto. Each person gets one per week, across all sessions. */
export interface Veto {
  id: string
  coupleId: string
  participant: Participant
  /** Monday of the week it was used, as YYYY-MM-DD in the app's time zone. */
  weekStart: string
  sessionId: string
  restaurantId: string
  createdAt: string
}

/**
 * What one person is allowed to see. The other person's picks are never in
 * here: only the overlap (once both have chosen) or the proposer's picks
 * (when falling back).
 */
export interface SessionView {
  id: string
  coupleId: string
  viewer: Participant
  status: SessionStatus
  filters: SessionFilters
  candidateIds: string[]
  createdAt: string
  expiresAt: string
  myPicks: string[] | null
  otherHasPicked: boolean
  /** Places both picked, best first, vetoed ones removed. Empty until both have picked. */
  overlap: string[]
  /** Overlap places sharing the best score. More than one means a tie. */
  tiedTop: string[]
  fallback: { proposer: Participant; chooser: Participant; proposals: string[] } | null
  vetoedIds: string[]
  /** Whether each person still has this week's veto. */
  vetoAvailable: Record<Participant, boolean>
  decidedRestaurantId: string | null
  decidedVia: DecidedVia | null
  endedReason: EndedReason | null
  partnerJoined: boolean
}

export type DecisionErrorCode =
  | 'expired'
  | 'wrong_phase'
  | 'no_picks'
  | 'too_many_picks'
  | 'duplicate'
  | 'not_in_candidates'
  | 'already_submitted'
  | 'not_in_options'
  | 'not_allowed'
  | 'veto_used'
  | 'no_tie'
  | 'no_candidates'
