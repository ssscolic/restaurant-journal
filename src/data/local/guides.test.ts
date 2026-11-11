import { beforeEach, describe, expect, it } from 'vitest'
import { ZodError } from 'zod'
import type { AppEvent } from '@/domain/types'
import { createLocalServices } from './index'
import { clearAll, readJson } from './storage'
import type { Services } from '../ports'

let s: Services
const COUPLE = 'couple-1'
const events = () => readJson<AppEvent[]>('events', [])

beforeEach(() => {
  clearAll()
  s = createLocalServices()
})

async function logVisit(restaurantId: string, extra: Record<string, unknown> = {}) {
  return s.checkIns.create({
    coupleId: COUPLE,
    sessionId: `sess-${restaurantId}`,
    restaurantId,
    verdict: 'yes',
    visitedOn: '2026-11-01',
    by: 'owner',
    ...extra,
  })
}

describe('guide settings', () => {
  it('creates a private guide with an unguessable link on first use, and keeps it', async () => {
    const guide = await s.guides.getForCouple(COUPLE)
    expect(guide).toMatchObject({ coupleId: COUPLE, title: null, isPublic: false, showDishNotes: true })
    expect(guide.slug).toMatch(/^[a-hj-km-np-z2-9]{10}$/)
    expect((await s.guides.getForCouple(COUPLE)).slug).toBe(guide.slug)
  })

  it('gives each couple a different link', async () => {
    const a = await s.guides.getForCouple('a')
    const b = await s.guides.getForCouple('b')
    expect(a.slug).not.toBe(b.slug)
  })

  it('updates title, sharing and tips independently', async () => {
    await s.guides.update(COUPLE, { title: '  Ana & Marko  ' })
    expect((await s.guides.getForCouple(COUPLE)).title).toBe('Ana & Marko')
    await s.guides.update(COUPLE, { isPublic: true })
    const g = await s.guides.update(COUPLE, { showDishNotes: false })
    expect(g).toMatchObject({ title: 'Ana & Marko', isPublic: true, showDishNotes: false })
  })

  it('treats an empty title as "use the default"', async () => {
    await s.guides.update(COUPLE, { title: 'Ours' })
    expect((await s.guides.update(COUPLE, { title: '   ' })).title).toBeNull()
    await s.guides.update(COUPLE, { title: 'Ours' })
    expect((await s.guides.update(COUPLE, { title: null })).title).toBeNull()
  })

  it('rejects a title that is too long', async () => {
    await expect(s.guides.update(COUPLE, { title: 'x'.repeat(61) })).rejects.toBeInstanceOf(ZodError)
  })
})

describe('public access', () => {
  it('is closed until sharing is turned on, and closes again when turned off', async () => {
    const { slug } = await s.guides.getForCouple(COUPLE)
    expect(await s.guides.getPublicBySlug(slug)).toBeNull()
    await s.guides.update(COUPLE, { isPublic: true })
    expect(await s.guides.getPublicBySlug(slug)).not.toBeNull()
    await s.guides.update(COUPLE, { isPublic: false })
    expect(await s.guides.getPublicBySlug(slug)).toBeNull()
  })

  it('returns null for unknown links', async () => {
    expect(await s.guides.getPublicBySlug('nonexistent')).toBeNull()
    expect(await s.guides.getPublicBySlug('')).toBeNull()
  })

  it('stops the old link working when a new one is made', async () => {
    const first = await s.guides.update(COUPLE, { isPublic: true })
    const second = await s.guides.regenerateSlug(COUPLE)
    expect(second.slug).not.toBe(first.slug)
    expect(second.isPublic).toBe(true)
    expect(await s.guides.getPublicBySlug(first.slug)).toBeNull()
    expect(await s.guides.getPublicBySlug(second.slug)).not.toBeNull()
  })

  it('shows what the couple has logged, and nothing private', async () => {
    await logVisit('seed_kafana-dva-hrasta', {
      occasionTags: ['parents'],
      dishNotes: 'get the lamb neck',
      amountSpent: 987654,
    })
    await logVisit('seed_burek-kod-mire', { verdict: 'no' })
    const { slug } = await s.guides.update(COUPLE, { isPublic: true, title: 'Our Belgrade' })

    const view = await s.guides.getPublicBySlug(slug)
    expect(view).toMatchObject({ title: 'Our Belgrade', placeCount: 1, showsDishNotes: true })
    expect(view?.groups).toHaveLength(1)
    expect(view?.groups[0]).toMatchObject({ id: 'parents' })
    expect(view?.groups[0]?.places[0]).toMatchObject({
      name: 'Kafana Dva Hrasta',
      dishNotes: 'get the lamb neck',
    })
    const json = JSON.stringify(view)
    expect(json).not.toContain('987654')
    expect(json).not.toContain(COUPLE)
    expect(json).not.toContain('seed_kafana')
    expect(json).not.toContain('Burek kod Mire')
  })

  it('follows changes straight away: turning tips off hides them', async () => {
    await logVisit('seed_kafana-dva-hrasta', { dishNotes: 'get the lamb neck' })
    const { slug } = await s.guides.update(COUPLE, { isPublic: true })
    await s.guides.update(COUPLE, { showDishNotes: false })
    expect(JSON.stringify(await s.guides.getPublicBySlug(slug))).not.toContain('lamb neck')
  })
})

describe('preview', () => {
  it('works while sharing is off and matches what the public would see', async () => {
    await logVisit('seed_kafana-dva-hrasta', { dishNotes: 'soup' })
    const preview = await s.guides.preview(COUPLE)
    expect(preview.placeCount).toBe(1)
    const { slug } = await s.guides.update(COUPLE, { isPublic: true })
    expect(await s.guides.getPublicBySlug(slug)).toEqual(preview)
  })
})

describe('analytics', () => {
  it('records guide_viewed for visits to a public guide only, without personal details', async () => {
    const { slug } = await s.guides.getForCouple(COUPLE)
    await s.guides.recordView(slug) // private: ignored
    await s.guides.recordView('nope') // unknown: ignored
    expect(events().filter((e) => e.name === 'guide_viewed')).toHaveLength(0)

    await s.guides.update(COUPLE, { isPublic: true })
    await s.guides.recordView(slug)
    const views = events().filter((e) => e.name === 'guide_viewed')
    expect(views).toHaveLength(1)
    expect(views[0]).toMatchObject({ coupleId: COUPLE, actor: 'visitor' })
    expect(views[0]?.props).toEqual({})
  })
})
