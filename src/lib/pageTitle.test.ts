import { describe, expect, it } from 'vitest'
import en from '@/i18n/locales/en.json'
import sr from '@/i18n/locales/sr-Latn.json'
import { formatDocumentTitle, pageTitleKey } from './pageTitle'

const lookup = (tree: unknown, key: string): unknown =>
  key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], tree)

describe('pageTitleKey', () => {
  it('names every screen of the owner app', () => {
    const paths = [
      '/', '/list', '/list/add', '/decide', '/decide/s1', '/checkin/s1', '/log', '/guide',
      '/settings', '/admin/metrics', '/welcome', '/onboarding', '/reset-password',
    ]
    expect(paths.filter((p) => pageTitleKey(p) === null)).toEqual([])
  })

  it('names every screen of the partner app, and never puts the secret link in the title', () => {
    const paths = ['/p/abc123', '/p/abc123/add', '/p/abc123/decide', '/p/abc123/decide/s1', '/p/abc123/checkin/s1']
    for (const p of paths) {
      const key = pageTitleKey(p)
      expect(key, p).not.toBeNull()
      expect(key).not.toContain('abc123')
    }
  })

  it('leaves the public guide to set its own title', () => {
    expect(pageTitleKey('/g/abcdefghij')).toBeNull()
  })

  it('ignores a trailing slash', () => {
    expect(pageTitleKey('/settings/')).toBe(pageTitleKey('/settings'))
  })

  it('only points at translations that exist in both languages', () => {
    const paths = [
      '/', '/list', '/list/add', '/decide', '/decide/s1', '/checkin/s1', '/log', '/guide',
      '/settings', '/admin/metrics', '/welcome', '/onboarding', '/reset-password', '/p/t',
    ]
    for (const p of paths) {
      const key = pageTitleKey(p)!
      expect(typeof lookup(en, key), `en ${key}`).toBe('string')
      expect(typeof lookup(sr, key), `sr ${key}`).toBe('string')
    }
  })
})

describe('formatDocumentTitle', () => {
  it('puts the page first and the app name last', () => {
    expect(formatDocumentTitle('Settings', 'TableMatch')).toBe('Settings · TableMatch')
  })
  it('falls back to the app name', () => {
    expect(formatDocumentTitle(null, 'TableMatch')).toBe('TableMatch')
  })
})
