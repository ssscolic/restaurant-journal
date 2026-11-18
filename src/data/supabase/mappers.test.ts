import { describe, expect, it } from 'vitest'
import {
  restaurantInsert,
  toCheckIn,
  toCouple,
  toGuide,
  toRestaurant,
  toWishlistItem,
  type CheckInRow,
  type CoupleWithPartner,
  type RestaurantRow,
} from './mappers'

const partner = {
  id: 'p1', couple_id: 'c1', display_name: 'Marko', rotation: 0, user_id: null,
  created_at: '2026-11-18T21:00:00+00:00',
}
const coupleRow: CoupleWithPartner = {
  id: 'c1', owner_id: 'u1', owner_name: 'Ana', monthly_budget: 30000, currency: 'RSD',
  created_at: '2026-11-18T21:58:50.532+00:00', partners: partner,
}

const restaurantRow: RestaurantRow = {
  id: 'seed_x', slug: 'x', source: 'seed', created_by_couple: null, name: 'X', neighborhood: 'Dorćol',
  cuisine: 'Serbian', price_level: 2, tags: ['hearty'], address: 'Dobračina 1', lat: 44.8, lng: 20.4,
  maps_url: null, instagram_url: null, created_at: '2026-11-18T21:00:00+00:00',
}

const checkInRow: CheckInRow = {
  id: 'k1', couple_id: 'c1', session_id: 's1', restaurant_id: 'seed_x', verdict: 'yes', dish_notes: 'soup',
  amount_spent: 4500, occasion_tags: ['parents'], visited_on: '2026-11-10', actor: 'owner',
  created_at: '2026-11-11T08:00:00.1+00:00', updated_at: '2026-11-11T08:05:00+00:00',
}

describe('toCouple', () => {
  it('maps a couple with its embedded partner, with an ISO timestamp', () => {
    expect(toCouple(coupleRow)).toEqual({
      id: 'c1', ownerId: 'u1', ownerName: 'Ana', partner: { id: 'p1', displayName: 'Marko' },
      monthlyBudget: 30000, currency: 'RSD', createdAt: '2026-11-18T21:58:50.532Z',
    })
  })

  it('accepts the partner as a one-item list too', () => {
    expect(toCouple({ ...coupleRow, partners: [partner] }).partner.displayName).toBe('Marko')
  })

  it('refuses a couple with no partner row instead of inventing one', () => {
    expect(() => toCouple({ ...coupleRow, partners: null })).toThrow(/partner/)
    expect(() => toCouple({ ...coupleRow, partners: [] })).toThrow(/partner/)
  })
})

describe('toRestaurant / restaurantInsert', () => {
  it('maps a curated place', () => {
    expect(toRestaurant(restaurantRow)).toMatchObject({
      id: 'seed_x', source: 'seed', createdByCoupleId: null, priceLevel: 2, neighborhood: 'Dorćol',
    })
  })

  it('keeps an unknown price as null and rejects an impossible one', () => {
    expect(toRestaurant({ ...restaurantRow, price_level: null }).priceLevel).toBeNull()
    expect(() => toRestaurant({ ...restaurantRow, price_level: 7 })).toThrow(/price/)
  })

  it('builds an insert for a couple\'s own place with defaults for missing details', () => {
    const insert = restaurantInsert({ name: '  Nova Kuhinja ' }, { id: 'rest_1', slug: 'nova-kuhinja', coupleId: 'c1' })
    expect(insert).toEqual({
      id: 'rest_1', slug: 'nova-kuhinja', source: 'user', created_by_couple: 'c1', name: 'Nova Kuhinja',
      neighborhood: '', cuisine: '', price_level: null, tags: [], address: '', maps_url: null, instagram_url: null,
    })
  })
})

describe('toWishlistItem', () => {
  it('maps a row and validates who added it', () => {
    const row = { id: 'w1', couple_id: 'c1', restaurant_id: 'seed_x', note: 'burek', source_url: null, added_by: 'partner', created_at: '2026-11-18T21:00:00+00:00' }
    expect(toWishlistItem(row)).toEqual({
      id: 'w1', coupleId: 'c1', restaurantId: 'seed_x', note: 'burek', sourceUrl: null, addedBy: 'partner',
      createdAt: '2026-11-18T21:00:00.000Z',
    })
    expect(() => toWishlistItem({ ...row, added_by: 'stranger' })).toThrow(/actor/)
  })
})

describe('toCheckIn', () => {
  it('maps every field, keeping the meal date as a plain date string', () => {
    expect(toCheckIn(checkInRow)).toEqual({
      id: 'k1', coupleId: 'c1', sessionId: 's1', restaurantId: 'seed_x', verdict: 'yes', dishNotes: 'soup',
      amountSpent: 4500, occasionTags: ['parents'], visitedOn: '2026-11-10', by: 'owner',
      createdAt: '2026-11-11T08:00:00.100Z', updatedAt: '2026-11-11T08:05:00.000Z',
    })
  })

  it('keeps "we didn\'t go" as a null verdict and rejects unknown ones', () => {
    expect(toCheckIn({ ...checkInRow, verdict: null, occasion_tags: [] }).verdict).toBeNull()
    expect(() => toCheckIn({ ...checkInRow, verdict: 'maybe' })).toThrow(/verdict/)
  })

  it('timestamps from the database sort correctly as text, whatever precision Postgres used', () => {
    const a = toCheckIn({ ...checkInRow, created_at: '2026-11-11T08:00:00.53+00:00' }).createdAt
    const b = toCheckIn({ ...checkInRow, created_at: '2026-11-11T08:00:00.532+00:00' }).createdAt
    expect([b, a].sort()).toEqual([a, b])
  })
})

describe('toGuide', () => {
  it('maps the settings', () => {
    expect(toGuide({
      couple_id: 'c1', slug: 'abcdefghjk', title: null, is_public: true, show_dish_notes: false,
      created_at: '2026-11-18T21:00:00+00:00', updated_at: '2026-11-18T22:00:00+00:00',
    })).toEqual({
      coupleId: 'c1', slug: 'abcdefghjk', title: null, isPublic: true, showDishNotes: false,
      createdAt: '2026-11-18T21:00:00.000Z', updatedAt: '2026-11-18T22:00:00.000Z',
    })
  })
})
