import { describe, expect, it } from 'vitest'
import type { CheckIn, Restaurant } from '@/domain/types'
import { budgetBoost, budgetStatus, spentInMonth } from './budget'

const NOW = new Date('2026-11-11T12:00:00Z') // 11 Nov: 20 days left -> 3 weekly outings

function checkIn(over: Partial<CheckIn>): CheckIn {
  return {
    id: 'c',
    coupleId: 'couple',
    sessionId: 's',
    restaurantId: 'r',
    verdict: 'yes',
    dishNotes: '',
    amountSpent: 3000,
    occasionTags: [],
    visitedOn: '2026-11-05',
    by: 'owner',
    createdAt: '2026-11-06T08:00:00Z',
    updatedAt: '2026-11-06T08:00:00Z',
    ...over,
  }
}

const place = (priceLevel: Restaurant['priceLevel']): Restaurant => ({
  id: `p${priceLevel}`, slug: 'x', source: 'seed', createdByCoupleId: null, name: 'x',
  neighborhood: '', cuisine: '', priceLevel, tags: [], address: '', lat: null, lng: null,
  mapsUrl: null, instagramUrl: null,
})

describe('spentInMonth', () => {
  it('adds up amounts by the date of the meal, not the date of the check-in', () => {
    const list = [
      checkIn({ visitedOn: '2026-11-30', amountSpent: 1000, createdAt: '2026-12-01T08:00:00Z' }),
      checkIn({ visitedOn: '2026-11-02', amountSpent: 2000 }),
      checkIn({ visitedOn: '2026-12-01', amountSpent: 5000 }),
      checkIn({ visitedOn: '2026-10-31', amountSpent: 7000 }),
    ]
    expect(spentInMonth(list, '2026-11')).toBe(3000)
    expect(spentInMonth(list, '2026-12')).toBe(5000)
  })

  it('treats a missing amount as nothing and ignores "we didn\'t go"', () => {
    const list = [
      checkIn({ amountSpent: null }),
      checkIn({ verdict: null, amountSpent: 9999 }),
      checkIn({ amountSpent: 1500 }),
    ]
    expect(spentInMonth(list, '2026-11')).toBe(1500)
  })

  it('is zero with no check-ins', () => {
    expect(spentInMonth([], '2026-11')).toBe(0)
  })
})

describe('budgetStatus', () => {
  it('is null without a budget', () => {
    expect(budgetStatus(null, [], NOW)).toBeNull()
    expect(budgetStatus(0, [], NOW)).toBeNull()
  })

  it('shows what is left and what each remaining weekly outing can cost', () => {
    const status = budgetStatus(30000, [checkIn({ amountSpent: 9000 })], NOW)
    expect(status).toEqual({ budget: 30000, spent: 9000, left: 21000, above: 0, perOuting: 7000 })
  })

  it('has one outing left on the last day of the month', () => {
    const status = budgetStatus(30000, [], new Date('2026-11-30T12:00:00Z'))
    expect(status?.perOuting).toBe(30000)
  })

  it('reports how far above plan without going negative', () => {
    const status = budgetStatus(30000, [checkIn({ amountSpent: 32000 })], NOW)
    expect(status).toMatchObject({ spent: 32000, left: 0, above: 2000, perOuting: 0 })
  })

  it('starts fresh in a new month', () => {
    const status = budgetStatus(30000, [checkIn({ visitedOn: '2026-11-20', amountSpent: 20000 })], new Date('2026-12-01T12:00:00Z'))
    expect(status?.spent).toBe(0)
    expect(status?.left).toBe(30000)
  })
})

describe('budgetBoost', () => {
  it('does nothing without a budget', () => {
    expect(budgetBoost(null)).toBeUndefined()
  })

  it('nudges places whose typical cost fits what is left per outing', () => {
    const boost = budgetBoost(budgetStatus(30000, [checkIn({ amountSpent: 9000 })], NOW))!
    expect(boost(place(1))).toBe(1) // 2,000 <= 7,000
    expect(boost(place(2))).toBe(1) // 4,500 <= 7,000
    expect(boost(place(3))).toBe(0) // 9,000 > 7,000
  })

  it('never penalizes: unknown prices and an empty budget score zero, not negative', () => {
    const boost = budgetBoost(budgetStatus(30000, [checkIn({ amountSpent: 32000 })], NOW))!
    expect(boost(place(null))).toBe(0)
    expect(boost(place(1))).toBe(0)
    expect([1, 2, 3, null].every((l) => boost(place(l as 1 | 2 | 3 | null)) >= 0)).toBe(true)
  })
})
