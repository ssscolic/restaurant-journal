import type { AppEvent } from '@/domain/types'
import {
  cancelSession,
  chooseFallback,
  confirmOverlap,
  createSession,
  drawFromOverlap,
  expireIfNeeded,
  submitPicks,
  vetoRestaurant,
  viewFor,
  rankOverlap,
} from '@/lib/decision/engine'
import type {
  DecisionSession,
  Participant,
  SessionFilters,
  SessionView,
  Veto,
} from '@/lib/decision/types'
import { newId } from '@/lib/utils'
import type { EventTracker, SessionRepository } from '../ports'
import { readJson, writeJson } from './storage'

const SESSIONS = 'sessions'
const VETOES = 'vetoes'

const isOpen = (s: DecisionSession) => s.status !== 'decided' && s.status !== 'ended'

export interface LocalSessionOptions {
  events: EventTracker
  now?: () => Date
  rng?: () => number
}

/**
 * Sessions held in the browser. All rules come from the pure engine; this
 * class only loads, saves, hides what each person must not see, and reports
 * analytics events when a session starts, finds an overlap or is decided.
 */
export class LocalSessionRepository implements SessionRepository {
  private events: EventTracker
  private now: () => Date
  private rng: () => number

  constructor(options: LocalSessionOptions) {
    this.events = options.events
    this.now = options.now ?? (() => new Date())
    this.rng = options.rng ?? Math.random
  }

  // ------------------------------------------------------------ storage

  private all(): DecisionSession[] {
    return readJson<DecisionSession[]>(SESSIONS, [])
  }

  private vetoes(coupleId: string): Veto[] {
    return readJson<Veto[]>(VETOES, []).filter((v) => v.coupleId === coupleId)
  }

  private save(session: DecisionSession, newVeto?: Veto): void {
    const all = this.all()
    const exists = all.some((s) => s.id === session.id)
    writeJson(SESSIONS, exists ? all.map((s) => (s.id === session.id ? session : s)) : [...all, session])
    if (newVeto) writeJson(VETOES, [...readJson<Veto[]>(VETOES, []), newVeto])
  }

  private load(sessionId: string): DecisionSession {
    const found = this.all().find((s) => s.id === sessionId)
    if (!found) throw new Error('Session not found')
    return found
  }

  private view(session: DecisionSession, viewer: Participant): SessionView {
    return viewFor(session, viewer, this.vetoes(session.coupleId), this.now())
  }

  private track(
    name: AppEvent['name'],
    session: DecisionSession,
    actor: AppEvent['actor'],
    props: AppEvent['props'] = {},
  ) {
    this.events.track({ name, coupleId: session.coupleId, actor, props: { sessionId: session.id, ...props } })
  }

  /** Applies a rule change, saves it, and records what it caused. */
  private apply(
    sessionId: string,
    viewer: Participant,
    change: (s: DecisionSession, now: Date, vetoes: Veto[]) => { session: DecisionSession; veto?: Veto },
  ): SessionView {
    const now = this.now()
    const before = this.load(sessionId)
    const { session: after, veto } = change(before, now, this.vetoes(before.coupleId))
    this.save(after, veto)

    if (before.status !== after.status) {
      if (after.status === 'revealed') {
        this.track('overlap_found', after, viewer, { matches: rankOverlap(after).length })
      }
      if (after.status === 'decided') {
        this.track('session_decided', after, viewer, { via: after.decidedVia })
      }
    }
    return this.view(after, viewer)
  }

  // ----------------------------------------------------------------- API

  async create(input: {
    coupleId: string
    filters: SessionFilters
    candidateIds: string[]
  }): Promise<SessionView> {
    const now = this.now()
    // Starting a new session replaces whatever was still open.
    for (const s of this.all()) {
      if (s.coupleId === input.coupleId && isOpen(expireIfNeeded(s, now))) {
        this.save(cancelSession(s, now))
      }
    }
    const session = createSession({
      id: newId('sess'),
      coupleId: input.coupleId,
      filters: input.filters,
      candidateIds: input.candidateIds,
      now,
    })
    this.save(session)
    this.track('session_started', session, 'owner', {
      candidates: session.candidateIds.length,
      mood: session.filters.mood,
    })
    return this.view(session, 'owner')
  }

  async getView(sessionId: string, viewer: Participant): Promise<SessionView | null> {
    const found = this.all().find((s) => s.id === sessionId)
    return found ? this.view(found, viewer) : null
  }

  async getActive(coupleId: string, viewer: Participant): Promise<SessionView | null> {
    const now = this.now()
    const open = this.all()
      .filter((s) => s.coupleId === coupleId && isOpen(expireIfNeeded(s, now)))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
    return open ? this.view(open, viewer) : null
  }

  async submitPicks(sessionId: string, viewer: Participant, ids: string[]): Promise<SessionView> {
    return this.apply(sessionId, viewer, (s, now) => ({ session: submitPicks(s, viewer, ids, now) }))
  }

  async confirm(sessionId: string, viewer: Participant, restaurantId: string): Promise<SessionView> {
    return this.apply(sessionId, viewer, (s, now) => ({
      session: confirmOverlap(s, restaurantId, now),
    }))
  }

  async draw(sessionId: string, viewer: Participant): Promise<SessionView> {
    return this.apply(sessionId, viewer, (s, now) => ({
      session: drawFromOverlap(s, this.rng, now),
    }))
  }

  async chooseFallback(
    sessionId: string,
    viewer: Participant,
    restaurantId: string,
  ): Promise<SessionView> {
    return this.apply(sessionId, viewer, (s, now) => ({
      session: chooseFallback(s, viewer, restaurantId, now),
    }))
  }

  async veto(sessionId: string, viewer: Participant, restaurantId: string): Promise<SessionView> {
    return this.apply(sessionId, viewer, (s, now, vetoes) =>
      vetoRestaurant(s, viewer, restaurantId, vetoes, now),
    )
  }

  async cancel(sessionId: string, viewer: Participant): Promise<SessionView> {
    return this.apply(sessionId, viewer, (s, now) => ({ session: cancelSession(s, now) }))
  }

  async markPartnerJoined(sessionId: string, via: 'link' | 'device'): Promise<void> {
    const s = this.all().find((x) => x.id === sessionId)
    if (!s || s.partnerJoinedAt) return
    this.save({ ...s, partnerJoinedAt: this.now().toISOString() })
    this.track('partner_joined', s, 'partner', { via })
  }

  /** Local-only: makes the latest decided session look 30 hours old, so its check-in is due. */
  async devBackdateLatestDecision(coupleId: string): Promise<boolean> {
    const latest = this.all()
      .filter((s) => s.coupleId === coupleId && s.status === 'decided' && s.decidedAt)
      .sort((a, b) => (b.decidedAt ?? '').localeCompare(a.decidedAt ?? ''))[0]
    if (!latest) return false
    const shift = (iso: string | null) =>
      iso === null ? null : new Date(new Date(iso).getTime() - 30 * 3_600_000).toISOString()
    this.save({
      ...latest,
      createdAt: shift(latest.createdAt) as string,
      decidedAt: shift(latest.decidedAt),
    })
    return true
  }

  async listForCouple(coupleId: string): Promise<DecisionSession[]> {
    const now = this.now()
    return this.all()
      .filter((s) => s.coupleId === coupleId)
      .map((s) => expireIfNeeded(s, now))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }
}
