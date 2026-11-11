import { describe, expect, it } from 'vitest'
import { daysInMonth, localDateString, localDayNumber, localMonthKey, localParts } from './time'

describe('Belgrade local time', () => {
  it('reads wall-clock parts in winter (UTC+1) and summer (UTC+2)', () => {
    expect(localParts(new Date('2026-11-10T19:00:00Z'))).toEqual({
      year: 2026, month: 11, day: 10, weekday: 1, hour: 20,
    })
    expect(localParts(new Date('2026-07-14T19:00:00Z'))).toMatchObject({ day: 14, hour: 21 })
  })

  it('reports midnight as hour 0, never 24', () => {
    expect(localParts(new Date('2026-11-10T23:00:00Z')).hour).toBe(0)
    expect(localParts(new Date('2026-11-10T23:00:00Z')).day).toBe(11)
  })

  it('moves to the next local date after local midnight, not UTC midnight', () => {
    expect(localDateString(new Date('2026-11-10T22:59:59Z'))).toBe('2026-11-10')
    expect(localDateString(new Date('2026-11-10T23:00:00Z'))).toBe('2026-11-11')
    expect(localDateString(new Date('2026-07-14T21:59:59Z'))).toBe('2026-07-14')
    expect(localDateString(new Date('2026-07-14T22:00:00Z'))).toBe('2026-07-15')
  })

  it('gives month keys by local date', () => {
    expect(localMonthKey(new Date('2026-11-30T22:59:59Z'))).toBe('2026-11')
    expect(localMonthKey(new Date('2026-11-30T23:00:00Z'))).toBe('2026-12')
  })

  it('counts whole local days between instants, across a daylight-saving change', () => {
    const a = new Date('2026-03-28T20:00:00Z') // Sat evening, CET
    const b = new Date('2026-03-29T20:00:00Z') // Sun evening, CEST (clocks changed overnight)
    expect(localDayNumber(b) - localDayNumber(a)).toBe(1)
  })

  it('knows month lengths, including leap years', () => {
    expect(daysInMonth(2026, 2)).toBe(28)
    expect(daysInMonth(2028, 2)).toBe(29)
    expect(daysInMonth(2026, 11)).toBe(30)
    expect(daysInMonth(2026, 12)).toBe(31)
  })
})
