import { describe, expect, it } from 'vitest'
import { formatRsd, parseAmount } from './money'

describe('parseAmount', () => {
  it('treats an empty field as "no amount"', () => {
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('   ')).toBeNull()
  })

  it('reads plain and grouped numbers', () => {
    expect(parseAmount('4500')).toBe(4500)
    expect(parseAmount('4.500')).toBe(4500)
    expect(parseAmount('4,500')).toBe(4500)
    expect(parseAmount('4 500')).toBe(4500)
    expect(parseAmount('12.345')).toBe(12345)
    expect(parseAmount('0')).toBe(0)
  })

  it('reads decimals and rounds to whole dinars', () => {
    expect(parseAmount('4500.5')).toBe(4501)
    expect(parseAmount('4500,4')).toBe(4500)
    expect(parseAmount('12.34')).toBe(12)
  })

  it('ignores a currency label', () => {
    expect(parseAmount('4500 RSD')).toBe(4500)
    expect(parseAmount('4.500 din')).toBe(4500)
  })

  it('rejects things that are not a sensible amount', () => {
    expect(parseAmount('abc')).toBe('invalid')
    expect(parseAmount('-5')).toBe('invalid')
    expect(parseAmount('1.2.3')).toBe('invalid')
    expect(parseAmount('45o0')).toBe('invalid')
    expect(parseAmount('2000000')).toBe('invalid') // a typo, not a dinner
    expect(parseAmount('1.234.567')).toBe('invalid')
  })
})

describe('formatRsd', () => {
  it('groups thousands the way each language does', () => {
    expect(formatRsd(4500, 'en')).toBe('4,500 RSD')
    expect(formatRsd(4500, 'sr-Latn')).toBe('4.500 RSD')
  })

  it('rounds to whole dinars', () => {
    expect(formatRsd(1234.6, 'en')).toBe('1,235 RSD')
  })
})
