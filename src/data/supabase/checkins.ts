import type { CheckIn, CheckInPatch, NewCheckIn } from '@/domain/types'
import { sanitizeCheckIn } from '@/lib/checkin/schema'
import { BackendError, unwrap } from '../errors'
import type { CheckInRepository, EventTracker } from '../ports'
import type { Client } from './client'
import { toCheckIn } from './mappers'

export class SupabaseCheckInRepository implements CheckInRepository {
  private client: Client
  private events: EventTracker

  constructor(client: Client, events: EventTracker) {
    this.client = client
    this.events = events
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
    const rows = unwrap(
      await this.client
        .from('check_ins')
        .select('*')
        .eq('couple_id', coupleId)
        .order('visited_on', { ascending: false })
        .order('created_at', { ascending: false }),
    )
    return rows.map(toCheckIn)
  }

  async getBySession(sessionId: string): Promise<CheckIn | null> {
    const { data, error } = await this.client
      .from('check_ins')
      .select('*')
      .eq('session_id', sessionId)
      .maybeSingle()
    if (error) throw new BackendError(error.message, error.code)
    return data ? toCheckIn(data) : null
  }

  /** One check-in per session: a second create returns the first. */
  async create(input: NewCheckIn): Promise<CheckIn> {
    const fields = sanitizeCheckIn(input)
    const { data, error } = await this.client
      .from('check_ins')
      .insert({
        couple_id: input.coupleId,
        session_id: input.sessionId,
        restaurant_id: input.restaurantId,
        verdict: fields.verdict,
        dish_notes: fields.dishNotes,
        amount_spent: fields.amountSpent,
        occasion_tags: fields.occasionTags,
        visited_on: input.visitedOn,
        actor: input.by,
      })
      .select('*')
      .single()

    if (error?.code === '23505') {
      const existing = await this.getBySession(input.sessionId)
      if (existing) return existing
    }
    if (error) throw new BackendError(error.message, error.code)

    const created = toCheckIn(data)
    // A skip ("we didn't go") is not a completed check-in.
    if (created.verdict !== null) this.track(created)
    return created
  }

  async update(checkInId: string, patch: CheckInPatch): Promise<CheckIn> {
    const current = toCheckIn(
      unwrap(await this.client.from('check_ins').select('*').eq('id', checkInId).single()),
    )
    const next = sanitizeCheckIn({
      verdict: patch.verdict === undefined ? current.verdict : patch.verdict,
      dishNotes: patch.dishNotes ?? current.dishNotes,
      amountSpent: patch.amountSpent === undefined ? current.amountSpent : patch.amountSpent,
      occasionTags: patch.occasionTags ?? current.occasionTags,
    })

    const updated = toCheckIn(
      unwrap(
        await this.client
          .from('check_ins')
          .update({
            verdict: next.verdict,
            dish_notes: next.dishNotes,
            amount_spent: next.amountSpent,
            occasion_tags: next.occasionTags,
          })
          .eq('id', checkInId)
          .select('*')
          .single(),
      ),
    )
    // Answering a meal that was previously skipped completes it.
    if (current.verdict === null && updated.verdict !== null) this.track(updated)
    return updated
  }
}
