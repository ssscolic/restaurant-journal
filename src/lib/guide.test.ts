import { describe, expect, it } from 'vitest'
import type { CheckIn, Restaurant } from '@/domain/types'
import { buildPublicGuide } from './guide'

const place = (id: string, over: Partial<Restaurant> = {}): Restaurant => ({
  id: `seed_${id}`,
  slug: id,
  source: 'seed',
  createdByCoupleId: null,
  name: `Place ${id.toUpperCase()}`,
  neighborhood: 'Dorćol',
  cuisine: 'Serbian',
  priceLevel: 2,
  tags: [],
  address: 'Dobračina 14',
  lat: 44.8,
  lng: 20.4,
  mapsUrl: null,
  instagramUrl: null,
  ...over,
})

let n = 0
function visit(restaurantId: string, over: Partial<CheckIn> = {}): CheckIn {
  n += 1
  return {
    id: `checkin-secret-${n}`,
    coupleId: 'couple-secret',
    sessionId: `session-secret-${n}`,
    restaurantId: `seed_${restaurantId}`,
    verdict: 'yes',
    dishNotes: '',
    amountSpent: 123456,
    occasionTags: [],
    visitedOn: '2026-11-01',
    by: 'owner',
    createdAt: '2026-11-02T08:00:00Z',
    updatedAt: '2026-11-02T08:00:00Z',
    ...over,
  }
}

const places = (...ids: string[]) => new Map(ids.map((id) => [`seed_${id}`, place(id)]))
const guide = { title: null, showDishNotes: true }

describe('which places are in the guide', () => {
  it('includes places they would go back to and leaves out the rest', () => {
    const result = buildPublicGuide({
      guide,
      restaurants: places('a', 'b', 'c', 'd'),
      checkIns: [
        visit('a', { verdict: 'yes' }),
        visit('b', { verdict: 'occasion' }),
        visit('c', { verdict: 'no' }),
        visit('d', { verdict: null }), // "we didn't go"
      ],
    })
    expect(result.groups.flatMap((g) => g.places.map((p) => p.slug)).sort()).toEqual(['a', 'b'])
    expect(result.placeCount).toBe(2)
  })

  it('goes by the most recent answer', () => {
    const changedMind = buildPublicGuide({
      guide,
      restaurants: places('a'),
      checkIns: [visit('a', { verdict: 'yes', visitedOn: '2026-10-01' }), visit('a', { verdict: 'no', visitedOn: '2026-11-01' })],
    })
    expect(changedMind.placeCount).toBe(0)

    const cameBack = buildPublicGuide({
      guide,
      restaurants: places('a'),
      checkIns: [visit('a', { verdict: 'no', visitedOn: '2026-10-01' }), visit('a', { verdict: 'yes', visitedOn: '2026-11-01' })],
    })
    expect(cameBack.placeCount).toBe(1)
  })

  it('skips places that no longer exist', () => {
    const result = buildPublicGuide({ guide, restaurants: places('a'), checkIns: [visit('gone')] })
    expect(result.placeCount).toBe(0)
    expect(result.groups).toEqual([])
  })

  it('is empty with no check-ins', () => {
    expect(buildPublicGuide({ guide, restaurants: new Map(), checkIns: [] })).toEqual({
      title: null,
      groups: [],
      placeCount: 0,
      showsDishNotes: true,
    })
  })
})

describe('grouping by occasion', () => {
  const restaurants = places('a', 'b', 'c')

  it('files a place under each of its occasions, in the standard order', () => {
    const result = buildPublicGuide({
      guide,
      restaurants,
      checkIns: [
        visit('a', { occasionTags: ['worth-the-wait', 'parents'] }),
        visit('b', { occasionTags: ['impressive'] }),
      ],
    })
    expect(result.groups.map((g) => [g.id, g.places.map((p) => p.slug)])).toEqual([
      ['parents', ['a']],
      ['impressive', ['b']],
      ['worth-the-wait', ['a']],
    ])
    expect(result.placeCount).toBe(2) // "a" is under two groups but counted once
  })

  it('puts places without an occasion under "more", last', () => {
    const result = buildPublicGuide({
      guide,
      restaurants,
      checkIns: [visit('a', { occasionTags: ['parents'] }), visit('b'), visit('c', { occasionTags: ['made-up'] })],
    })
    expect(result.groups.map((g) => g.id)).toEqual(['parents', 'more'])
    expect(result.groups[1]?.places.map((p) => p.slug)).toEqual(['b', 'c'])
  })

  it('leaves out empty groups and sorts places by name', () => {
    const result = buildPublicGuide({
      guide,
      restaurants,
      checkIns: [visit('c', { occasionTags: ['parents'] }), visit('a', { occasionTags: ['parents'] })],
    })
    expect(result.groups).toHaveLength(1)
    expect(result.groups[0]?.places.map((p) => p.slug)).toEqual(['a', 'c'])
  })

  it('combines occasion tags from every visit they would repeat', () => {
    const result = buildPublicGuide({
      guide,
      restaurants,
      checkIns: [
        visit('a', { occasionTags: ['parents'], visitedOn: '2026-09-01' }),
        visit('a', { occasionTags: ['impressive'], visitedOn: '2026-11-01' }),
      ],
    })
    expect(result.groups.map((g) => g.id)).toEqual(['parents', 'impressive'])
  })
})

describe('dish tips', () => {
  const restaurants = places('a')

  it('shows the latest tip when tips are on', () => {
    const result = buildPublicGuide({
      guide,
      restaurants,
      checkIns: [
        visit('a', { dishNotes: 'old tip', visitedOn: '2026-09-01' }),
        visit('a', { dishNotes: '  get the lamb neck, skip dessert ', visitedOn: '2026-11-01' }),
      ],
    })
    expect(result.groups[0]?.places[0]?.dishNotes).toBe('get the lamb neck, skip dessert')
  })

  it('falls back to an earlier tip if the latest visit had none', () => {
    const result = buildPublicGuide({
      guide,
      restaurants,
      checkIns: [
        visit('a', { dishNotes: 'order the soup', visitedOn: '2026-09-01' }),
        visit('a', { dishNotes: '', visitedOn: '2026-11-01' }),
      ],
    })
    expect(result.groups[0]?.places[0]?.dishNotes).toBe('order the soup')
  })

  it('shows no tips at all when they are turned off', () => {
    const result = buildPublicGuide({
      guide: { title: null, showDishNotes: false },
      restaurants,
      checkIns: [visit('a', { dishNotes: 'a secret tip' })],
    })
    expect(result.groups[0]?.places[0]?.dishNotes).toBeNull()
    expect(JSON.stringify(result)).not.toContain('a secret tip')
  })

  it('ignores notes from a visit they would not repeat', () => {
    const result = buildPublicGuide({
      guide,
      restaurants,
      checkIns: [
        visit('a', { verdict: 'no', dishNotes: 'awful', visitedOn: '2026-09-01' }),
        visit('a', { verdict: 'yes', dishNotes: '', visitedOn: '2026-11-01' }),
      ],
    })
    expect(result.groups[0]?.places[0]?.dishNotes).toBeNull()
  })
})

describe('privacy: what can never reach the public page', () => {
  it('contains no amounts, dates, internal ids, couple data or session data', () => {
    const result = buildPublicGuide({
      guide: { title: 'Our Belgrade', showDishNotes: true },
      restaurants: new Map([['seed_a', place('a', { createdByCoupleId: 'couple-secret', lat: 44.81234, lng: 20.45678 })]]),
      checkIns: [visit('a', { dishNotes: 'good', occasionTags: ['parents'] })],
    })
    const json = JSON.stringify(result)
    for (const secret of [
      '123456', // amount spent
      'couple-secret',
      'checkin-secret',
      'session-secret',
      'seed_a', // internal restaurant id
      '2026-11-01', // visit date
      '2026-11-02', // created at
      '44.81234', // coordinates
      'owner',
      'amountSpent',
      'visitedOn',
    ]) {
      expect(json, `leaked: ${secret}`).not.toContain(secret)
    }
  })

  it('exposes only the expected fields on each place', () => {
    const result = buildPublicGuide({
      guide,
      restaurants: places('a'),
      checkIns: [visit('a')],
    })
    expect(Object.keys(result.groups[0]!.places[0]!).sort()).toEqual([
      'cuisine', 'dishNotes', 'instagramUrl', 'mapsUrl', 'name', 'neighborhood', 'priceLevel', 'slug',
    ])
    expect(Object.keys(result).sort()).toEqual(['groups', 'placeCount', 'showsDishNotes', 'title'])
  })
})

describe('links', () => {
  it('uses the saved Maps and Instagram links when they are safe', () => {
    const result = buildPublicGuide({
      guide,
      restaurants: new Map([
        ['seed_a', place('a', {
          mapsUrl: 'https://maps.app.goo.gl/abc',
          instagramUrl: 'https://www.instagram.com/someaccount/',
        })],
      ]),
      checkIns: [visit('a')],
    })
    const p = result.groups[0]!.places[0]!
    expect(p.mapsUrl).toBe('https://maps.app.goo.gl/abc')
    expect(p.instagramUrl).toBe('https://www.instagram.com/someaccount/')
  })

  it('falls back to a Maps search, and drops anything that is not the right kind of link', () => {
    const result = buildPublicGuide({
      guide,
      restaurants: new Map([
        ['seed_a', place('a', { mapsUrl: 'javascript:alert(1)', instagramUrl: 'https://evil.example/phish' })],
      ]),
      checkIns: [visit('a')],
    })
    const p = result.groups[0]!.places[0]!
    expect(p.mapsUrl).toMatch(/^https:\/\/www\.google\.com\/maps\/search\//)
    expect(p.mapsUrl).toContain(encodeURIComponent('Place A'))
    expect(p.instagramUrl).toBeNull()
  })

  it('carries the title through', () => {
    expect(buildPublicGuide({ guide: { title: 'Ana & Marko', showDishNotes: true }, restaurants: new Map(), checkIns: [] }).title).toBe('Ana & Marko')
  })
})
