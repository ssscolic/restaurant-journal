import { decision } from '@/config/decision'
import { newId } from '@/lib/utils'
import type {
  DecidedVia,
  DecisionErrorCode,
  DecisionSession,
  Participant,
  SessionFilters,
  SessionView,
  Veto,
} from './types'
import { weekStart } from './week'

/**
 * The rules of a decision session as pure functions: no storage, no UI, no
 * clock of its own (callers pass `now`). Every function returns a new session
 * and throws a DecisionError when a rule is broken.
 */

export class DecisionError extends Error {
  readonly code: DecisionErrorCode
  constructor(code: DecisionErrorCode, message?: string) {
    super(message ?? code)
    this.name = 'DecisionError'
    this.code = code
  }
}

export const otherParticipant = (p: Participant): Participant => (p === 'owner' ? 'partner' : 'owner')

const isTerminal = (s: DecisionSession) => s.status === 'decided' || s.status === 'ended'

// ---------------------------------------------------------------- lifecycle

export function createSession(input: {
  id: string
  coupleId: string
  filters: SessionFilters
  candidateIds: string[]
  now: Date
  fallbackProposer?: Participant
}): DecisionSession {
  if (input.candidateIds.length === 0) throw new DecisionError('no_candidates')
  return {
    id: input.id,
    coupleId: input.coupleId,
    filters: input.filters,
    candidateIds: [...new Set(input.candidateIds)],
    status: 'picking',
    createdAt: input.now.toISOString(),
    picks: { owner: null, partner: null },
    fallbackProposer: input.fallbackProposer ?? 'owner',
    vetoedIds: [],
    decidedRestaurantId: null,
    decidedVia: null,
    decidedAt: null,
    endedReason: null,
    endedAt: null,
    partnerJoinedAt: null,
  }
}

export function expiresAt(s: DecisionSession): Date {
  return new Date(new Date(s.createdAt).getTime() + decision.sessionTtlHours * 3_600_000)
}

/** Closes an unfinished session whose time is up. Finished sessions are returned unchanged. */
export function expireIfNeeded(s: DecisionSession, now: Date): DecisionSession {
  if (isTerminal(s) || now < expiresAt(s)) return s
  return { ...s, status: 'ended', endedReason: 'expired', endedAt: expiresAt(s).toISOString() }
}

function assertOpen(s: DecisionSession, now: Date): void {
  if (expireIfNeeded(s, now).endedReason === 'expired') throw new DecisionError('expired')
  if (isTerminal(s)) throw new DecisionError('wrong_phase', `session is ${s.status}`)
}

export function cancelSession(s: DecisionSession, now: Date): DecisionSession {
  assertOpen(s, now)
  return { ...s, status: 'ended', endedReason: 'cancelled', endedAt: now.toISOString() }
}

// ------------------------------------------------------------------ overlap

export interface ScoredPlace {
  id: string
  /** Sum of both ranks (1 = first choice). Lower is better; 2 means both picked it first. */
  score: number
}

/** Places both people picked, best first, ignoring vetoed ones. */
export function rankOverlap(s: DecisionSession): ScoredPlace[] {
  const { owner, partner } = s.picks
  if (!owner || !partner) return []
  return owner
    .filter((id) => partner.includes(id) && !s.vetoedIds.includes(id))
    .map((id) => ({ id, score: owner.indexOf(id) + partner.indexOf(id) + 2 }))
    .sort(
      (a, b) =>
        a.score - b.score || s.candidateIds.indexOf(a.id) - s.candidateIds.indexOf(b.id),
    )
}

/** Overlap places sharing the best score. */
export function tiedTop(s: DecisionSession): string[] {
  const ranked = rankOverlap(s)
  const best = ranked[0]?.score
  return ranked.filter((p) => p.score === best).map((p) => p.id)
}

/** What the fallback chooser picks from: the proposer's picks minus anything vetoed. */
export function fallbackProposals(s: DecisionSession): string[] {
  return (s.picks[s.fallbackProposer] ?? []).filter((id) => !s.vetoedIds.includes(id))
}

export const fallbackChooser = (s: DecisionSession): Participant =>
  otherParticipant(s.fallbackProposer)

// -------------------------------------------------------------------- picks

export function submitPicks(
  s: DecisionSession,
  participant: Participant,
  restaurantIds: string[],
  now: Date,
): DecisionSession {
  assertOpen(s, now)
  if (s.status !== 'picking') throw new DecisionError('wrong_phase')
  if (s.picks[participant] !== null) throw new DecisionError('already_submitted')
  if (restaurantIds.length === 0) throw new DecisionError('no_picks')
  if (restaurantIds.length > decision.maxPicks) throw new DecisionError('too_many_picks')
  if (new Set(restaurantIds).size !== restaurantIds.length) throw new DecisionError('duplicate')
  if (restaurantIds.some((id) => !s.candidateIds.includes(id))) {
    throw new DecisionError('not_in_candidates')
  }

  const next: DecisionSession = { ...s, picks: { ...s.picks, [participant]: [...restaurantIds] } }
  if (next.picks.owner === null || next.picks.partner === null) return next
  return resolveAfterChange(next, now)
}

/** Moves a session whose picks (or vetoes) changed to the right phase. */
function resolveAfterChange(s: DecisionSession, now: Date): DecisionSession {
  if (rankOverlap(s).length > 0) return { ...s, status: 'revealed' }
  if (fallbackProposals(s).length > 0) return { ...s, status: 'fallback' }
  return { ...s, status: 'ended', endedReason: 'no_options', endedAt: now.toISOString() }
}

// ---------------------------------------------------------------- deciding

function decide(
  s: DecisionSession,
  restaurantId: string,
  via: DecidedVia,
  now: Date,
): DecisionSession {
  return {
    ...s,
    status: 'decided',
    decidedRestaurantId: restaurantId,
    decidedVia: via,
    decidedAt: now.toISOString(),
  }
}

/** Both picked it, so either person can say "let's go". */
export function confirmOverlap(
  s: DecisionSession,
  restaurantId: string,
  now: Date,
): DecisionSession {
  assertOpen(s, now)
  if (s.status !== 'revealed') throw new DecisionError('wrong_phase')
  if (!rankOverlap(s).some((p) => p.id === restaurantId)) throw new DecisionError('not_in_options')
  return decide(s, restaurantId, 'overlap', now)
}

/** Breaks a tie at the top of the overlap at random. `rng` returns [0, 1). */
export function drawFromOverlap(
  s: DecisionSession,
  rng: () => number,
  now: Date,
): DecisionSession {
  assertOpen(s, now)
  if (s.status !== 'revealed') throw new DecisionError('wrong_phase')
  const tied = tiedTop(s)
  if (tied.length < 2) throw new DecisionError('no_tie')
  const index = Math.min(Math.floor(rng() * tied.length), tied.length - 1)
  return decide(s, tied[index] as string, 'draw', now)
}

/** The fallback chooser takes one of the proposer's picks. */
export function chooseFallback(
  s: DecisionSession,
  participant: Participant,
  restaurantId: string,
  now: Date,
): DecisionSession {
  assertOpen(s, now)
  if (s.status !== 'fallback') throw new DecisionError('wrong_phase')
  if (participant !== fallbackChooser(s)) throw new DecisionError('not_allowed')
  if (!fallbackProposals(s).includes(restaurantId)) throw new DecisionError('not_in_options')
  return decide(s, restaurantId, 'fallback', now)
}

// -------------------------------------------------------------------- veto

/** Each person has one veto per Monday-to-Sunday week, shared across sessions. */
export function vetoAvailable(weeklyVetoes: Veto[], participant: Participant, now: Date): boolean {
  const week = weekStart(now)
  return !weeklyVetoes.some((v) => v.participant === participant && v.weekStart === week)
}

/**
 * Strikes one place. In the reveal it removes a matched place; if that was the
 * last match the session falls back. In the fallback only the chooser may veto,
 * and if every proposal is struck the session ends without a decision.
 */
export function vetoRestaurant(
  s: DecisionSession,
  participant: Participant,
  restaurantId: string,
  weeklyVetoes: Veto[],
  now: Date,
): { session: DecisionSession; veto: Veto } {
  assertOpen(s, now)
  if (s.status === 'revealed') {
    if (!rankOverlap(s).some((p) => p.id === restaurantId)) throw new DecisionError('not_in_options')
  } else if (s.status === 'fallback') {
    if (participant !== fallbackChooser(s)) throw new DecisionError('not_allowed')
    if (!fallbackProposals(s).includes(restaurantId)) throw new DecisionError('not_in_options')
  } else {
    throw new DecisionError('wrong_phase')
  }
  if (!vetoAvailable(weeklyVetoes, participant, now)) throw new DecisionError('veto_used')

  const veto: Veto = {
    id: newId('veto'),
    coupleId: s.coupleId,
    participant,
    weekStart: weekStart(now),
    sessionId: s.id,
    restaurantId,
    createdAt: now.toISOString(),
  }
  const struck = { ...s, vetoedIds: [...s.vetoedIds, restaurantId] }
  return { session: resolveAfterChange(struck, now), veto }
}

// ------------------------------------------------------------------- views

/**
 * What `viewer` may see. The other person's picks are never included: once
 * both have chosen, only the overlap is revealed, and in a fallback only the
 * proposer's picks.
 */
export function viewFor(
  session: DecisionSession,
  viewer: Participant,
  weeklyVetoes: Veto[],
  now: Date,
): SessionView {
  const s = expireIfNeeded(session, now)
  const bothPicked = s.picks.owner !== null && s.picks.partner !== null
  const overlap = bothPicked ? rankOverlap(s).map((p) => p.id) : []
  // No overlap left after both picked means the session reached the fallback.
  const reachedFallback = bothPicked && overlap.length === 0

  return {
    id: s.id,
    coupleId: s.coupleId,
    viewer,
    status: s.status,
    filters: s.filters,
    candidateIds: s.candidateIds,
    createdAt: s.createdAt,
    expiresAt: expiresAt(s).toISOString(),
    myPicks: s.picks[viewer],
    otherHasPicked: s.picks[otherParticipant(viewer)] !== null,
    overlap,
    tiedTop: bothPicked ? tiedTop(s) : [],
    fallback: reachedFallback
      ? {
          proposer: s.fallbackProposer,
          chooser: fallbackChooser(s),
          proposals: fallbackProposals(s),
        }
      : null,
    vetoedIds: s.vetoedIds,
    vetoAvailable: {
      owner: vetoAvailable(weeklyVetoes, 'owner', now),
      partner: vetoAvailable(weeklyVetoes, 'partner', now),
    },
    decidedRestaurantId: s.decidedRestaurantId,
    decidedVia: s.decidedVia,
    endedReason: s.endedReason,
    partnerJoined: s.partnerJoinedAt !== null,
  }
}
