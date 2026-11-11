import { describe, expect, it } from 'vitest'
import type { CheckIn } from '@/domain/types'
import { placeHistory } from './history'

const c = (restaurantId: string, verdict: CheckIn['verdict'], visitedOn: string, createdAt = `${visitedOn}T09:00:00Z`): CheckIn => ({
  id: `${restaurantId}-${visitedOn}`, coupleId: 'x', sessionId: `${restaurantId}-${visitedOn}`, restaurantId,
  verdict, dishNotes: '', amountSpent: null, occasionTags: [], visitedOn, by: 'owner', createdAt, updatedAt: createdAt,
})

describe('placeHistory', () => {
  it('sorts places into go-back, visited and never-again', () => {
    const h = placeHistory([
      c('a', 'yes', '2026-11-01'),
      c('b', 'occasion', '2026-11-02'),
      c('d', 'no', '2026-11-03'),
    ])
    expect([...h.goBackIds].sort()).toEqual(['a', 'b'])
    expect([...h.visitedIds].sort()).toEqual(['a', 'b', 'd'])
    expect([...h.excludeIds]).toEqual(['d'])
  })

  it('does not count "we didn\'t go" as a visit', () => {
    const h = placeHistory([c('a', null, '2026-11-01')])
    expect(h.visitedIds.size).toBe(0)
    expect(h.goBackIds.size).toBe(0)
    expect(h.excludeIds.size).toBe(0)
  })

  it('lets the most recent visit decide when someone changes their mind', () => {
    const h = placeHistory([c('a', 'no', '2026-10-01'), c('a', 'yes', '2026-11-01')])
    expect(h.goBackIds.has('a')).toBe(true)
    expect(h.excludeIds.has('a')).toBe(false)
    const reverse = placeHistory([c('a', 'yes', '2026-10-01'), c('a', 'no', '2026-11-01')])
    expect(reverse.excludeIds.has('a')).toBe(true)
    expect(reverse.goBackIds.has('a')).toBe(false)
  })

  it('is empty with no check-ins', () => {
    const h = placeHistory([])
    expect(h.goBackIds.size + h.visitedIds.size + h.excludeIds.size).toBe(0)
  })
})
