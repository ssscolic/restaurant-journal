import { describe, expect, it } from 'vitest'
import type { PriceLevel, Restaurant } from '@/domain/types'
import { buildCandidates, matchesFilters } from './candidates'
import { EMPTY_FILTERS, type SessionFilters } from './types'

function place(id: string, over: Partial<Restaurant> = {}): Restaurant {
  return {
    id,
    slug: id,
    source: 'seed',
    createdByCoupleId: null,
    name: id,
    neighborhood: 'Dorćol',
    cuisine: 'Serbian',
    priceLevel: 2,
    tags: [],
    address: '',
    lat: 44.82,
    lng: 20.46,
    mapsUrl: null,
    instagramUrl: null,
    ...over,
  }
}

const none = new Set<string>()
const build = (
  restaurants: Restaurant[],
  filters: Partial<SessionFilters> = {},
  extra: Partial<Parameters<typeof buildCandidates>[0]> = {},
) =>
  buildCandidates({
    restaurants,
    wishlistIds: none,
    goBackIds: none,
    visitedIds: none,
    filters: { ...EMPTY_FILTERS, ...filters },
    seed: 'session-1',
    ...extra,
  })

describe('filters', () => {
  const all = [
    place('cheap', { priceLevel: 1 }),
    place('mid', { priceLevel: 2 }),
    place('fancy', { priceLevel: 3, neighborhood: 'Vračar', cuisine: 'Italian' }),
    place('mystery', { priceLevel: null as PriceLevel | null }),
  ]

  it('returns everything when no filter is set', () => {
    expect(build(all).map((r) => r.id).sort()).toEqual(['cheap', 'fancy', 'mid', 'mystery'])
  })

  it('filters by price, keeping places with an unknown price', () => {
    expect(build(all, { priceLevels: [1] }).map((r) => r.id).sort()).toEqual(['cheap', 'mystery'])
    expect(build(all, { priceLevels: [2, 3] }).map((r) => r.id).sort()).toEqual(['fancy', 'mid', 'mystery'])
  })

  it('filters by neighborhood and cuisine', () => {
    expect(build(all, { neighborhoods: ['Vračar'] }).map((r) => r.id)).toEqual(['fancy'])
    expect(build(all, { cuisines: ['Italian'] }).map((r) => r.id)).toEqual(['fancy'])
    expect(build(all, { neighborhoods: ['Zemun'] })).toEqual([])
  })

  it('combines filters (all must match)', () => {
    // Dorćol + €€€: the only Dorćol place that can qualify is the one with an unknown price.
    expect(build(all, { neighborhoods: ['Dorćol'], priceLevels: [3] }).map((r) => r.id)).toEqual(['mystery'])
    expect(build(all, { neighborhoods: ['Vračar'], priceLevels: [1] })).toEqual([])
  })
})

describe('mood', () => {
  const all = [
    place('salad', { tags: ['light'] }),
    place('stew', { tags: ['hearty'] }),
    place('plain'),
    place('opened-lately', { tags: ['new'] }),
    place('been-there'),
  ]

  it('light and hearty keep only places with that tag', () => {
    expect(build(all, { mood: 'light' }).map((r) => r.id)).toEqual(['salad'])
    expect(build(all, { mood: 'hearty' }).map((r) => r.id)).toEqual(['stew'])
  })

  it('"something new" drops places they have been to and favors new openings', () => {
    const result = build(all, { mood: 'new' }, { visitedIds: new Set(['been-there', 'stew']) })
    const ids = result.map((r) => r.id)
    expect(ids).not.toContain('been-there')
    expect(ids).not.toContain('stew')
    expect(ids[0]).toBe('opened-lately')
  })
})

describe('history', () => {
  const all = [place('liked'), place('disliked'), place('untried'), place('visited')]

  it('never offers a place they said no to, even if it is on the want-to-try list', () => {
    const result = build(all, {}, { excludeIds: new Set(['disliked']), wishlistIds: new Set(['disliked']) })
    expect(result.map((r) => r.id)).not.toContain('disliked')
    expect(result).toHaveLength(3)
  })

  it('ranks places they would go back to above untried ones', () => {
    const result = build(all, {}, { goBackIds: new Set(['liked']), visitedIds: new Set(['liked']) })
    expect(result[0]?.id).toBe('liked')
  })

  it('does not favor would-go-back places when they want something new', () => {
    const result = build(
      all,
      { mood: 'new' },
      { goBackIds: new Set(['liked']), visitedIds: new Set(['liked', 'visited']) },
    )
    expect(result.map((r) => r.id).sort()).toEqual(['disliked', 'untried'])
  })
})

describe('distance', () => {
  const origin = { lat: 44.8125, lng: 20.4612 } // central Belgrade
  const near = place('near', { lat: 44.8176, lng: 20.457 })
  const far = place('far', { lat: 44.8478, lng: 20.4126 }) // Zemun, ~6 km
  const unknown = place('unknown', { lat: null, lng: null })

  it('excludes places beyond the radius but keeps those without coordinates', () => {
    const ids = build([near, far, unknown], { maxKm: 2, origin }).map((r) => r.id).sort()
    expect(ids).toEqual(['near', 'unknown'])
  })

  it('ignores the radius when no origin is known', () => {
    expect(build([near, far], { maxKm: 2, origin: null })).toHaveLength(2)
  })

  it('matchesFilters agrees', () => {
    expect(matchesFilters(far, { ...EMPTY_FILTERS, maxKm: 2, origin })).toBe(false)
    expect(matchesFilters(near, { ...EMPTY_FILTERS, maxKm: 2, origin })).toBe(true)
  })
})

describe('ranking and limit', () => {
  const many = Array.from({ length: 30 }, (_, i) => place(`p${i}`))

  it('puts want-to-try and would-go-back places first', () => {
    const result = build(many, {}, { wishlistIds: new Set(['p20']), goBackIds: new Set(['p25']) })
    expect(result[0]?.id).toBe('p20') // wishlist +3
    expect(result[1]?.id).toBe('p25') // go-back +2
  })

  it('applies filters to want-to-try places too', () => {
    const wish = place('wish', { neighborhood: 'Zemun' })
    const result = build([wish, ...many], { neighborhoods: ['Dorćol'] }, { wishlistIds: new Set(['wish']) })
    expect(result.map((r) => r.id)).not.toContain('wish')
  })

  it('gives budget-friendly places a nudge without excluding others', () => {
    const cheap = place('cheap', { priceLevel: 1 })
    const result = build([...many, cheap], {}, { budgetBoost: (r) => (r.priceLevel === 1 ? 1 : 0) })
    expect(result[0]?.id).toBe('cheap')
    expect(result.length).toBe(12)
  })

  it('caps the number of candidates', () => {
    expect(build(many)).toHaveLength(12)
    expect(build(many, {}, { limit: 5 })).toHaveLength(5)
  })

  it('is stable for one seed and varies between seeds', () => {
    const a1 = build(many, {}, { seed: 'a' }).map((r) => r.id)
    const a2 = build(many, {}, { seed: 'a' }).map((r) => r.id)
    const b = build(many, {}, { seed: 'b' }).map((r) => r.id)
    expect(a1).toEqual(a2)
    expect(b).not.toEqual(a1)
  })
})
