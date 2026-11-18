import type { User as SupabaseUser } from '@supabase/supabase-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthFailure, BackendError, isUniqueViolation, unwrap } from '../errors'
import { SupabaseAuthService, toAuthFailure, toUser } from './auth'

const user = (over: Partial<SupabaseUser> = {}): SupabaseUser =>
  ({
    id: 'u1', email: 'ana.test@example.com', user_metadata: {}, app_metadata: {},
    aud: 'authenticated', created_at: '', ...over,
  }) as SupabaseUser

describe('toUser', () => {
  it('uses the name from the sign-in provider when there is one', () => {
    expect(toUser(user({ user_metadata: { full_name: '  Ana Petrović ' } }))?.displayName).toBe('Ana Petrović')
    expect(toUser(user({ user_metadata: { name: 'Ana P' } }))?.displayName).toBe('Ana P')
  })

  it('guesses a first name from the email otherwise', () => {
    expect(toUser(user())).toEqual({ id: 'u1', email: 'ana.test@example.com', displayName: 'Ana' })
    expect(toUser(user({ user_metadata: { full_name: '   ' } }))?.displayName).toBe('Ana')
    expect(toUser(user({ user_metadata: { full_name: 42 } }))?.displayName).toBe('Ana')
  })

  it('is null for nobody, or for someone without an email address', () => {
    expect(toUser(null)).toBeNull()
    expect(toUser(undefined)).toBeNull()
    expect(toUser(user({ email: undefined }))).toBeNull()
  })
})

describe('toAuthFailure', () => {
  it('recognizes rate limits', () => {
    expect(toAuthFailure({ message: 'x', code: 'over_email_send_rate_limit' }).kind).toBe('rate_limited')
    expect(toAuthFailure({ message: 'x', status: 429 }).kind).toBe('rate_limited')
  })

  it('recognizes an address the email sender will not deliver to yet', () => {
    expect(toAuthFailure({ message: 'x', code: 'email_address_not_authorized' }).kind).toBe('email_not_allowed')
  })

  it('recognizes a sign-in method that is switched off', () => {
    expect(toAuthFailure({ message: 'Unsupported provider: provider is not enabled' }).kind).toBe('provider_disabled')
    expect(toAuthFailure({ message: 'x', code: 'provider_disabled' }).kind).toBe('provider_disabled')
  })

  it('falls back to a generic failure and keeps the original message', () => {
    const failure = toAuthFailure({ message: 'something odd' })
    expect(failure).toBeInstanceOf(AuthFailure)
    expect(failure.kind).toBe('failed')
    expect(failure.message).toBe('something odd')
  })
})

describe('unwrap', () => {
  it('returns the data', () => {
    expect(unwrap({ data: { id: 1 }, error: null })).toEqual({ id: 1 })
    expect(unwrap({ data: [], error: null })).toEqual([])
  })

  it('throws a BackendError carrying the database error code', () => {
    try {
      unwrap({ data: null, error: { message: 'duplicate key', code: '23505' } })
      expect.unreachable()
    } catch (e) {
      expect(e).toBeInstanceOf(BackendError)
      expect(isUniqueViolation(e)).toBe(true)
    }
  })

  it('treats a missing row as an error rather than returning null', () => {
    expect(() => unwrap({ data: null, error: null })).toThrow(BackendError)
  })

  it('only flags unique violations as such', () => {
    expect(isUniqueViolation(new BackendError('x', '42501'))).toBe(false)
    expect(isUniqueViolation(new Error('23505'))).toBe(false)
  })
})

describe('SupabaseAuthService Google sign-in', () => {
  const config = { url: 'https://example.supabase.co', key: 'public-key' }

  // The service builds the redirect address from the page's origin; Node has no window.
  beforeEach(() => vi.stubGlobal('window', { location: { origin: 'http://localhost:5173' } }))
  afterEach(() => vi.unstubAllGlobals())

  function service(settings: { ok: boolean; body?: unknown } | 'network-error') {
    let oauthCalls = 0
    const client = {
      auth: {
        signInWithOAuth: async () => {
          oauthCalls += 1
          return { error: null }
        },
      },
    } as unknown as ConstructorParameters<typeof SupabaseAuthService>[0]
    const fakeFetch = (async () => {
      if (settings === 'network-error') throw new Error('offline')
      return { ok: settings.ok, json: async () => settings.body }
    }) as unknown as typeof fetch
    return { auth: new SupabaseAuthService(client, config, fakeFetch), calls: () => oauthCalls }
  }

  it('does not send the browser to Google when the provider is switched off', async () => {
    const { auth, calls } = service({ ok: true, body: { external: { email: true, google: false } } })
    await expect(auth.signInWithProvider('google')).rejects.toMatchObject({ kind: 'provider_disabled' })
    expect(calls()).toBe(0)
  })

  it('goes ahead when the provider is on', async () => {
    const { auth, calls } = service({ ok: true, body: { external: { google: true } } })
    await auth.signInWithProvider('google')
    expect(calls()).toBe(1)
  })

  it('lets the real attempt decide if the settings check itself fails', async () => {
    for (const settings of ['network-error', { ok: false }] as const) {
      const { auth, calls } = service(settings)
      await auth.signInWithProvider('google')
      expect(calls()).toBe(1)
    }
  })

  it('only supports Google', async () => {
    const { auth, calls } = service({ ok: true, body: { external: { google: true } } })
    await expect(auth.signInWithProvider('apple')).rejects.toMatchObject({ kind: 'provider_disabled' })
    expect(calls()).toBe(0)
  })

  it('calls the real fetch the way browsers require (not as a method of the service)', async () => {
    let calledOn: unknown = 'not called'
    vi.stubGlobal('fetch', function (this: unknown) {
      calledOn = this
      return Promise.resolve({ ok: true, json: async () => ({ external: { google: false } }) })
    })
    const client = { auth: { signInWithOAuth: async () => ({ error: null }) } } as unknown as ConstructorParameters<typeof SupabaseAuthService>[0]
    const auth = new SupabaseAuthService(client, config) // default fetch
    await expect(auth.signInWithProvider('google')).rejects.toMatchObject({ kind: 'provider_disabled' })
    expect(calledOn).not.toBe(auth)
    expect(calledOn).not.toBe('not called')
  })
})
