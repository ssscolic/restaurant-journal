import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Restaurant } from '@/domain/types'
import { loadSeedRestaurants } from './index'
import { seedToSql } from './sql'

const FILE = join(process.cwd(), 'supabase/seed.sql')

describe('supabase/seed.sql', () => {
  it('matches the restaurant seed file (regenerate with UPDATE_SEED_SQL=1)', () => {
    const generated = seedToSql(loadSeedRestaurants())
    if (process.env.UPDATE_SEED_SQL) writeFileSync(FILE, generated)
    expect(readFileSync(FILE, 'utf8')).toBe(generated)
  })

  it('has one row per curated restaurant, all marked as seed with no owner', () => {
    const sql = readFileSync(FILE, 'utf8')
    const rows = sql.match(/^ {2}\('seed_/gm) ?? []
    expect(rows.length).toBe(loadSeedRestaurants().length)
    expect(rows.length).toBeGreaterThanOrEqual(50)
    expect(sql).toContain("where public.restaurants.source = 'seed'")
  })
})

describe('seedToSql escaping', () => {
  const nasty: Restaurant = {
    id: 'seed_x', slug: 'x', source: 'seed', createdByCoupleId: null,
    name: "O'Brien's'); drop table public.couples; --", neighborhood: 'Dorćol', cuisine: 'Serbian',
    priceLevel: null, tags: ["it's", 'light'], address: "Dobračina 1'", lat: 44.8, lng: 20.4,
    mapsUrl: null, instagramUrl: 'https://www.instagram.com/o_brien/',
  }

  it('doubles every single quote so values cannot break out of their literal', () => {
    const sql = seedToSql([nasty])
    expect(sql).toContain("'O''Brien''s''); drop table public.couples; --'")
    expect(sql).toContain("array['it''s', 'light']::text[]")
    expect(sql).toContain("'Dobračina 1'''")
  })

  it('writes null for unknown values and keeps other columns', () => {
    const sql = seedToSql([nasty])
    expect(sql).toMatch(/'Serbian', null, array\[/) // unknown price
    expect(sql).toContain("'https://www.instagram.com/o_brien/'")
  })

  it('rejects numbers that are not finite', () => {
    expect(() => seedToSql([{ ...nasty, lat: Number.NaN }])).toThrow(/finite/)
  })
})
