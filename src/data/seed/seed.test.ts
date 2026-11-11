import { describe, expect, it } from 'vitest'
import { loadSeedRestaurants } from './index'
import { slugify } from '@/lib/utils'

describe('seed restaurants', () => {
  const all = loadSeedRestaurants()

  it('contains about fifty restaurants', () => {
    expect(all.length).toBeGreaterThanOrEqual(50)
  })

  it('has unique slugs and ids', () => {
    expect(new Set(all.map((r) => r.slug)).size).toBe(all.length)
    expect(new Set(all.map((r) => r.id)).size).toBe(all.length)
  })

  it('covers the required Belgrade neighborhoods and all price levels', () => {
    const hoods = new Set(all.map((r) => r.neighborhood))
    for (const h of ['Dorćol', 'Vračar', 'Savamala', 'Zemun', 'Novi Beograd']) {
      expect(hoods.has(h)).toBe(true)
    }
    expect(new Set(all.map((r) => r.priceLevel))).toEqual(new Set([1, 2, 3]))
  })

  it('rejects malformed rows and duplicate names', () => {
    const row = {
      name: 'A', neighborhood: 'X', cuisine: 'Y', price: 2,
      tags: [], address: 'Z', lat: 44.8, lng: 20.4,
    }
    expect(() => loadSeedRestaurants({ restaurants: [{ ...row, price: 5 }] })).toThrow()
    expect(() => loadSeedRestaurants({ restaurants: [row, row] })).toThrow(/Duplicate/)
  })
})

describe('slugify', () => {
  it('folds Serbian Latin diacritics', () => {
    expect(slugify('Čubura Đurđevdan Šuma')).toBe('cubura-djurdjevdan-suma')
  })
})
