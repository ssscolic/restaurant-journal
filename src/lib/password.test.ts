import { describe, expect, it } from 'vitest'
import { PASSWORD_MAX_BYTES, PASSWORD_MIN, checkPassword } from './password'

describe('checkPassword', () => {
  it('requires something', () => {
    expect(checkPassword('')).toBe('required')
  })

  it('requires a minimum length, counted in characters', () => {
    expect(checkPassword('a'.repeat(PASSWORD_MIN - 1))).toBe('too_short')
    expect(checkPassword('a'.repeat(PASSWORD_MIN))).toBeNull()
  })

  it('does not trim: spaces count, and an all-space password is long enough', () => {
    expect(checkPassword(' '.repeat(PASSWORD_MIN))).toBeNull()
    expect(checkPassword('  abc  ')).toBe('too_short') // 7 characters including the spaces
  })

  it('refuses more than 72 bytes, because the backend would ignore the rest', () => {
    expect(checkPassword('a'.repeat(PASSWORD_MAX_BYTES))).toBeNull()
    expect(checkPassword('a'.repeat(PASSWORD_MAX_BYTES + 1))).toBe('too_long')
  })

  it('counts bytes, not characters, for the upper limit', () => {
    // "š" is 2 bytes in UTF-8: 37 of them is 74 bytes but only 37 characters.
    expect(checkPassword('š'.repeat(37))).toBe('too_long')
    expect(checkPassword('š'.repeat(36))).toBeNull()
  })

  it('has no rules about symbols or digits', () => {
    expect(checkPassword('aaaaaaaa')).toBeNull()
    expect(checkPassword('correct horse battery staple')).toBeNull()
  })
})
