import type { Guide, GuidePatch, PublicGuide, Restaurant } from '@/domain/types'
import { applyGuidePatch, buildPublicGuide } from '@/lib/guide'
import { BackendError, unwrap } from '../errors'
import type { CheckInRepository, EventTracker, GuideRepository, RestaurantProvider } from '../ports'
import type { Client } from './client'
import { toGuide } from './mappers'

/**
 * The owner's guide settings. Creating the guide and replacing its secret link go through database
 * functions, because a client may not write the link itself.
 *
 * INTERIM: the public methods can only see a guide when the signed-in owner is the one asking
 * (the database gives anonymous visitors no access). Real public access arrives with the
 * server function for `/g/:slug`, which will replace `getPublicBySlug` and `recordView`.
 */
export class SupabaseGuideRepository implements GuideRepository {
  private client: Client
  private checkIns: CheckInRepository
  private restaurants: RestaurantProvider
  private events: EventTracker

  constructor(options: {
    client: Client
    checkIns: CheckInRepository
    restaurants: RestaurantProvider
    events: EventTracker
  }) {
    this.client = options.client
    this.checkIns = options.checkIns
    this.restaurants = options.restaurants
    this.events = options.events
  }

  async getForCouple(coupleId: string): Promise<Guide> {
    const guide = toGuide(unwrap(await this.client.rpc('get_or_create_guide')))
    if (guide.coupleId !== coupleId) throw new BackendError('That guide belongs to another couple')
    return guide
  }

  async update(coupleId: string, patch: GuidePatch): Promise<Guide> {
    const current = await this.getForCouple(coupleId)
    const next = applyGuidePatch(current, patch)
    const row = unwrap(
      await this.client
        .from('guides')
        .update({ title: next.title, is_public: next.isPublic, show_dish_notes: next.showDishNotes })
        .eq('couple_id', coupleId)
        .select('*')
        .single(),
    )
    return toGuide(row)
  }

  async regenerateSlug(coupleId: string): Promise<Guide> {
    await this.getForCouple(coupleId) // make sure there is one to replace
    return toGuide(unwrap(await this.client.rpc('regenerate_guide_slug')))
  }

  private async build(guide: Guide): Promise<PublicGuide> {
    const [checkIns, restaurants] = await Promise.all([
      this.checkIns.listForCouple(guide.coupleId),
      this.restaurants.list(),
    ])
    const byId = new Map<string, Restaurant>(restaurants.map((r) => [r.id, r]))
    return buildPublicGuide({ guide, checkIns, restaurants: byId })
  }

  async preview(coupleId: string): Promise<PublicGuide> {
    return this.build(await this.getForCouple(coupleId))
  }

  /** INTERIM: the owner's own public guide, found through the owner's access. Null for anyone else. */
  private async findOwnPublic(slug: string): Promise<Guide | null> {
    const { data, error } = await this.client
      .from('guides')
      .select('*')
      .eq('slug', slug)
      .eq('is_public', true)
      .maybeSingle()
    if (error) return null // not signed in, or no access
    return data ? toGuide(data) : null
  }

  async getPublicBySlug(slug: string): Promise<PublicGuide | null> {
    const guide = await this.findOwnPublic(slug)
    return guide ? this.build(guide) : null
  }

  async recordView(slug: string): Promise<void> {
    const guide = await this.findOwnPublic(slug)
    if (!guide) return
    this.events.track({ name: 'guide_viewed', coupleId: guide.coupleId, actor: 'visitor', props: {} })
  }
}
