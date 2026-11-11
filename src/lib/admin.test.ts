import { describe, expect, it } from 'vitest'
import { isAdmin, parseAdminEmails } from './admin'

describe('parseAdminEmails', () => {
  it('trims, lowercases and drops empties', () => {
    expect(parseAdminEmails(' Ana@Example.com , ,marko@example.com,')).toEqual(['ana@example.com', 'marko@example.com'])
    expect(parseAdminEmails('')).toEqual([])
    expect(parseAdminEmails(undefined)).toEqual([])
  })
})

describe('isAdmin', () => {
  it('only allows listed emails, ignoring case', () => {
    expect(isAdmin('ANA@example.com', 'ana@example.com', false)).toBe(true)
    expect(isAdmin('someone@example.com', 'ana@example.com', true)).toBe(false) // list wins over dev mode
  })

  it('without a list, allows anyone signed in during development only', () => {
    expect(isAdmin('anyone@example.com', undefined, true)).toBe(true)
    expect(isAdmin('anyone@example.com', '', false)).toBe(false)
  })

  it('never allows someone who is not signed in', () => {
    expect(isAdmin(null, 'ana@example.com', true)).toBe(false)
    expect(isAdmin(undefined, undefined, true)).toBe(false)
    expect(isAdmin('', undefined, true)).toBe(false)
  })

  it('does not treat a partial match as a match', () => {
    expect(isAdmin('ana@example.com.evil.test', 'ana@example.com', false)).toBe(false)
    expect(isAdmin('xana@example.com', 'ana@example.com', false)).toBe(false)
  })
})
