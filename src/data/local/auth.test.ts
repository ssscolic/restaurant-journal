import { beforeEach, describe, expect, it } from 'vitest'
import type { User } from '@/domain/types'
import { LocalAuthService } from './auth'
import { clearAll, readJson } from './storage'

let auth: LocalAuthService

beforeEach(() => {
  clearAll()
  auth = new LocalAuthService()
})

const failureOf = async (p: Promise<unknown>) => {
  try {
    await p
  } catch (e) {
    return (e as { kind?: string }).kind
  }
  return 'resolved'
}

describe('local auth (demo stand-in with the real backend\'s behavior)', () => {
  it('creates an account and signs the person in', async () => {
    expect(await auth.signUp('Ana.Test@Example.com ', 'correct horse')).toBe('signed_in')
    expect(await auth.getUser()).toEqual({ id: 'user_ana_test_example_com', email: 'ana.test@example.com', displayName: 'Ana' })
  })

  it('refuses a second account for the same email, whatever its capitalization', async () => {
    await auth.signUp('ana@example.com', 'correct horse')
    expect(await failureOf(auth.signUp('ANA@example.com', 'something else'))).toBe('user_exists')
  })

  it('signs in with the right password only', async () => {
    await auth.signUp('ana@example.com', 'correct horse')
    await auth.signOut()
    expect(await auth.getUser()).toBeNull()

    expect(await failureOf(auth.signInWithPassword('ana@example.com', 'wrong horse'))).toBe('invalid_credentials')
    expect(await auth.getUser()).toBeNull()

    await auth.signInWithPassword(' Ana@Example.com', 'correct horse')
    expect((await auth.getUser())?.email).toBe('ana@example.com')
  })

  it('does not reveal whether an account exists', async () => {
    await auth.signUp('ana@example.com', 'correct horse')
    const wrongPassword = await failureOf(auth.signInWithPassword('ana@example.com', 'nope nope'))
    const noAccount = await failureOf(auth.signInWithPassword('nobody@example.com', 'correct horse'))
    expect(wrongPassword).toBe('invalid_credentials')
    expect(noAccount).toBe(wrongPassword)
  })

  it('never stores the password in readable form', async () => {
    await auth.signUp('ana@example.com', 'correct horse battery')
    const stored = JSON.stringify(readJson('accounts', {}))
    expect(stored).not.toContain('correct horse')
    expect(stored).toMatch(/[0-9a-f]{64}/)
  })

  it('changes the password for the signed-in person', async () => {
    await auth.signUp('ana@example.com', 'old password')
    await auth.updatePassword('new password')
    await auth.signOut()
    expect(await failureOf(auth.signInWithPassword('ana@example.com', 'old password'))).toBe('invalid_credentials')
    await auth.signInWithPassword('ana@example.com', 'new password')
    expect((await auth.getUser())?.email).toBe('ana@example.com')
  })

  it('cannot change a password when nobody is signed in', async () => {
    expect(await failureOf(auth.updatePassword('new password'))).toBe('failed')
  })

  it('tells listeners when someone signs in and out', async () => {
    const seen: (User | null)[] = []
    const stop = auth.onChange((u) => seen.push(u))
    await auth.signUp('ana@example.com', 'correct horse')
    await auth.signOut()
    stop()
    await auth.signInWithPassword('ana@example.com', 'correct horse')
    expect(seen.map((u) => u?.email ?? null)).toEqual(['ana@example.com', null])
  })

  it('resolves a reset request the same way for any address', async () => {
    await expect(auth.requestPasswordReset('nobody@example.com')).resolves.toBeUndefined()
  })

  it('has no social sign-in', async () => {
    expect(await failureOf(auth.signInWithProvider('google'))).toBe('provider_disabled')
  })
})
