import { z } from 'zod'
import type { Guide, GuidePatch, PublicGuide, Restaurant } from '@/domain/types'
import { buildPublicGuide } from '@/lib/guide'
import type { CheckInRepository, EventTracker, GuideRepository, RestaurantProvider } from '../ports'
import { readJson, writeJson } from './storage'

const KEY = 'guides'

type GuideMap = Record<string, Guide> // keyed by coupleId

const SLUG_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789' // no look-alikes (i, l, o, 0, 1)
const SLUG_LENGTH = 10

/** 10 random characters: ~49 bits, unguessable and short enough to read aloud. */
function randomSlug(): string {
  const bytes = new Uint8Array(SLUG_LENGTH)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => SLUG_ALPHABET[b % SLUG_ALPHABET.length]).join('')
}

const patchSchema = z.object({
  title: z.string().trim().max(60).nullable().optional(),
  isPublic: z.boolean().optional(),
  showDishNotes: z.boolean().optional(),
})

export interface LocalGuideOptions {
  checkIns: CheckInRepository
  restaurants: RestaurantProvider
  events: EventTracker
  now?: () => Date
}

export class LocalGuideRepository implements GuideRepository {
  private checkIns: CheckInRepository
  private restaurants: RestaurantProvider
  private events: EventTracker
  private now: () => Date

  constructor(options: LocalGuideOptions) {
    this.checkIns = options.checkIns
    this.restaurants = options.restaurants
    this.events = options.events
    this.now = options.now ?? (() => new Date())
  }

  private all(): GuideMap {
    return readJson<GuideMap>(KEY, {})
  }

  private save(guide: Guide) {
    writeJson(KEY, { ...this.all(), [guide.coupleId]: guide })
  }

  private uniqueSlug(): string {
    const taken = new Set(Object.values(this.all()).map((g) => g.slug))
    let slug = randomSlug()
    while (taken.has(slug)) slug = randomSlug()
    return slug
  }

  async getForCouple(coupleId: string): Promise<Guide> {
    const existing = this.all()[coupleId]
    if (existing) return existing
    const stamp = this.now().toISOString()
    const guide: Guide = {
      coupleId,
      slug: this.uniqueSlug(),
      title: null,
      isPublic: false,
      showDishNotes: true,
      createdAt: stamp,
      updatedAt: stamp,
    }
    this.save(guide)
    return guide
  }

  async update(coupleId: string, patch: GuidePatch): Promise<Guide> {
    const current = await this.getForCouple(coupleId)
    const parsed = patchSchema.parse(patch)
    const title = parsed.title === undefined ? current.title : parsed.title === null || parsed.title === '' ? null : parsed.title
    const next: Guide = {
      ...current,
      title,
      isPublic: parsed.isPublic ?? current.isPublic,
      showDishNotes: parsed.showDishNotes ?? current.showDishNotes,
      updatedAt: this.now().toISOString(),
    }
    this.save(next)
    return next
  }

  async regenerateSlug(coupleId: string): Promise<Guide> {
    const current = await this.getForCouple(coupleId)
    const next = { ...current, slug: this.uniqueSlug(), updatedAt: this.now().toISOString() }
    this.save(next)
    return next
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

  private findPublic(slug: string): Guide | null {
    const guide = Object.values(this.all()).find((g) => g.slug === slug)
    return guide && guide.isPublic ? guide : null
  }

  async getPublicBySlug(slug: string): Promise<PublicGuide | null> {
    const guide = this.findPublic(slug)
    return guide ? this.build(guide) : null
  }

  async recordView(slug: string): Promise<void> {
    const guide = this.findPublic(slug)
    if (!guide) return
    this.events.track({ name: 'guide_viewed', coupleId: guide.coupleId, actor: 'visitor', props: {} })
  }
}
