import { beforeEach, describe, expect, it } from 'vitest'
import { createLocalServices } from './index'
import { clearAll } from './storage'
import type { Services } from '../ports'

// In Node there is no window, so the storage wrapper falls back to memory.
let s: Services
let coupleId: string

beforeEach(async () => {
  clearAll()
  s = createLocalServices()
  const couple = await s.couples.create({ ownerId: 'u1', ownerName: 'Ana', partnerName: 'Marko' })
  coupleId = couple.id
})

describe('wishlist', () => {
  it('adds, lists newest first, edits notes and removes', async () => {
    const a = await s.wishlist.add({ coupleId, restaurantId: 'seed_a', addedBy: 'owner' })
    await new Promise((r) => setTimeout(r, 2))
    const b = await s.wishlist.add({ coupleId, restaurantId: 'seed_b', note: ' burek ', addedBy: 'partner' })
    expect(b.note).toBe('burek')
    expect((await s.wishlist.list(coupleId)).map((i) => i.id)).toEqual([b.id, a.id])

    const edited = await s.wishlist.updateNote(a.id, '  known for the lamb neck ')
    expect(edited.note).toBe('known for the lamb neck')

    await s.wishlist.remove(a.id)
    expect((await s.wishlist.list(coupleId)).map((i) => i.id)).toEqual([b.id])
  })

  it('ignores a duplicate restaurant for the same couple', async () => {
    const first = await s.wishlist.add({ coupleId, restaurantId: 'seed_a', addedBy: 'owner' })
    const again = await s.wishlist.add({ coupleId, restaurantId: 'seed_a', addedBy: 'partner' })
    expect(again.id).toBe(first.id)
    expect(await s.wishlist.list(coupleId)).toHaveLength(1)
  })

  it("keeps couples' lists separate and caps note length", async () => {
    await s.wishlist.add({ coupleId, restaurantId: 'seed_a', addedBy: 'owner', note: 'x'.repeat(500) })
    await s.wishlist.add({ coupleId: 'other', restaurantId: 'seed_a', addedBy: 'owner' })
    const mine = await s.wishlist.list(coupleId)
    expect(mine).toHaveLength(1)
    expect(mine[0]?.note).toHaveLength(280)
  })
})

describe('partner access', () => {
  it('returns a stable token that resolves to the couple', async () => {
    const token = await s.partners.getInviteToken(coupleId)
    expect(token).toMatch(/^[0-9a-f]{48}$/)
    expect(await s.partners.getInviteToken(coupleId)).toBe(token)
    expect(await s.partners.resolve(token)).toEqual({
      coupleId,
      ownerName: 'Ana',
      partnerName: 'Marko',
    })
  })

  it('does not resolve unknown tokens', async () => {
    expect(await s.partners.resolve('nope')).toBeNull()
    expect(await s.partners.resolve('')).toBeNull()
  })

  it('gives each couple a different token', async () => {
    const other = await s.couples.create({ ownerId: 'u2', ownerName: 'B', partnerName: 'C' })
    expect(await s.partners.getInviteToken(other.id)).not.toBe(await s.partners.getInviteToken(coupleId))
  })
})

describe('restaurants', () => {
  it('searches without caring about diacritics', async () => {
    const hits = await s.restaurants.search('cubura')
    expect(hits.some((r) => r.name === 'Čubura Brunch Club')).toBe(true)
  })

  it('creates a user restaurant with unknown price and a unique slug', async () => {
    const a = await s.restaurants.create({ name: 'Nova Kuhinja' }, coupleId)
    const b = await s.restaurants.create({ name: 'Nova Kuhinja' }, coupleId)
    expect(a.priceLevel).toBeNull()
    expect(a.source).toBe('user')
    expect(a.createdByCoupleId).toBe(coupleId)
    expect(b.slug).not.toBe(a.slug)
    expect((await s.restaurants.getById(a.id))?.name).toBe('Nova Kuhinja')
    expect((await s.restaurants.search('nova kuhinja')).length).toBe(2)
  })

  it('keeps unknown-price places when filtering by price', async () => {
    const added = await s.restaurants.create({ name: 'Mystery Place' }, coupleId)
    const hits = await s.restaurants.list({ priceLevels: [1] })
    expect(hits.some((r) => r.id === added.id)).toBe(true)
    expect(hits.every((r) => r.priceLevel === null || r.priceLevel === 1)).toBe(true)
  })
})
