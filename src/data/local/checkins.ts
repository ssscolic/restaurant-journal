import type { CheckIn, CheckInPatch, NewCheckIn } from '@/domain/types'
import { sanitizeCheckIn } from '@/lib/checkin/schema'
import { newId } from '@/lib/utils'
import type { CheckInRepository, EventTracker } from '../ports'
import { readJson, writeJson } from './storage'

const KEY = 'checkins'

export interface LocalCheckInOptions {
  events: EventTracker
  now?: () => Date
}

export class LocalCheckInRepository implements CheckInRepository {
  private events: EventTracker
  private now: () => Date

  constructor(options: LocalCheckInOptions) {
    this.events = options.events
    this.now = options.now ?? (() => new Date())
  }

  private all(): CheckIn[] {
    return readJson<CheckIn[]>(KEY, [])
  }

  private track(c: CheckIn) {
    this.events.track({
      name: 'check_in_completed',
      coupleId: c.coupleId,
      actor: c.by,
      props: {
        sessionId: c.sessionId,
        verdict: c.verdict,
        hasAmount: c.amountSpent !== null,
        hasNotes: c.dishNotes !== '',
      },
    })
  }

  async listForCouple(coupleId: string): Promise<CheckIn[]> {
    return this.all()
      .filter((c) => c.coupleId === coupleId)
      .sort((a, b) => b.visitedOn.localeCompare(a.visitedOn) || b.createdAt.localeCompare(a.createdAt))
  }

  async getBySession(sessionId: string): Promise<CheckIn | null> {
    return this.all().find((c) => c.sessionId === sessionId) ?? null
  }

  async create(input: NewCheckIn): Promise<CheckIn> {
    const existing = await this.getBySession(input.sessionId)
    if (existing) return existing

    const stamp = this.now().toISOString()
    const checkIn: CheckIn = {
      id: newId('checkin'),
      coupleId: input.coupleId,
      sessionId: input.sessionId,
      restaurantId: input.restaurantId,
      ...sanitizeCheckIn(input),
      visitedOn: input.visitedOn,
      by: input.by,
      createdAt: stamp,
      updatedAt: stamp,
    }
    writeJson(KEY, [...this.all(), checkIn])
    // A skip ("we didn't go") is not a completed check-in.
    if (checkIn.verdict !== null) this.track(checkIn)
    return checkIn
  }

  async update(checkInId: string, patch: CheckInPatch): Promise<CheckIn> {
    const all = this.all()
    const current = all.find((c) => c.id === checkInId)
    if (!current) throw new Error('Check-in not found')

    const next: CheckIn = {
      ...current,
      ...sanitizeCheckIn({
        verdict: patch.verdict === undefined ? current.verdict : patch.verdict,
        dishNotes: patch.dishNotes ?? current.dishNotes,
        amountSpent: patch.amountSpent === undefined ? current.amountSpent : patch.amountSpent,
        occasionTags: patch.occasionTags ?? current.occasionTags,
      }),
      updatedAt: this.now().toISOString(),
    }
    writeJson(
      KEY,
      all.map((c) => (c.id === checkInId ? next : c)),
    )
    // Answering a meal that was previously skipped completes it.
    if (current.verdict === null && next.verdict !== null) this.track(next)
    return next
  }
}
