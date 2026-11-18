import { describe, expect, it } from 'vitest'
import { parseBackend } from './backend'

describe('parseBackend', () => {
  it('defaults to local when unset or empty', () => {
    expect(parseBackend(undefined)).toBe('local')
    expect(parseBackend('')).toBe('local')
  })

  it('accepts the two known values', () => {
    expect(parseBackend('local')).toBe('local')
    expect(parseBackend('supabase')).toBe('supabase')
  })

  it('rejects anything else instead of quietly using local mode', () => {
    for (const bad of ['Supabase', 'supa', 'true', ' supabase', 'production']) {
      expect(() => parseBackend(bad), bad).toThrow(/VITE_BACKEND/)
    }
  })
})
