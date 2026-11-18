import type { AuthProvider, User } from '@/domain/types'
import { AuthFailure } from '../errors'
import type { AuthService, SignUpResult } from '../ports'
import { nameFromEmail } from '@/lib/utils'
import { readJson, removeKey, writeJson } from './storage'

const SESSION = 'session'
const ACCOUNTS = 'accounts'

type Accounts = Record<string, string> // email -> password fingerprint

const normalize = (email: string) => email.trim().toLowerCase()

/** A one-way fingerprint so the demo never stores a password in readable form. Not real security. */
async function fingerprint(email: string, password: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${email}\u0000${password}`)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

function userFor(email: string): User {
  return {
    id: `user_${email.replaceAll(/[^a-z0-9]/g, '_')}`,
    email,
    displayName: nameFromEmail(email),
  }
}

/**
 * Front-end-only stand-in for Supabase Auth, with the same behavior: you must create an account
 * before signing in, a wrong password is refused, and creating an account twice is refused.
 * Everything stays on this device, so it is for demos only.
 */
export class LocalAuthService implements AuthService {
  private listeners = new Set<(user: User | null) => void>()

  private emit(user: User | null) {
    for (const l of this.listeners) l(user)
  }

  private startSession(email: string) {
    const user = userFor(email)
    writeJson(SESSION, user)
    this.emit(user)
  }

  async getUser(): Promise<User | null> {
    return readJson<User | null>(SESSION, null)
  }

  onChange(listener: (user: User | null) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  async signUp(email: string, password: string): Promise<SignUpResult> {
    const address = normalize(email)
    const accounts = readJson<Accounts>(ACCOUNTS, {})
    if (accounts[address]) throw new AuthFailure('user_exists')
    writeJson(ACCOUNTS, { ...accounts, [address]: await fingerprint(address, password) })
    this.startSession(address)
    return 'signed_in'
  }

  async signInWithPassword(email: string, password: string): Promise<void> {
    const address = normalize(email)
    const stored = readJson<Accounts>(ACCOUNTS, {})[address]
    // The same error for "no such account" and "wrong password", as the real backend does.
    if (!stored || stored !== (await fingerprint(address, password))) {
      throw new AuthFailure('invalid_credentials')
    }
    this.startSession(address)
  }

  /** Nothing is sent in the demo; it resolves the same way for every address. */
  async requestPasswordReset(_email: string): Promise<void> {}

  async updatePassword(newPassword: string): Promise<void> {
    const user = await this.getUser()
    if (!user) throw new AuthFailure('failed', 'Not signed in')
    const accounts = readJson<Accounts>(ACCOUNTS, {})
    writeJson(ACCOUNTS, { ...accounts, [user.email]: await fingerprint(user.email, newPassword) })
  }

  async signInWithProvider(_provider: AuthProvider): Promise<void> {
    throw new AuthFailure('provider_disabled', 'Social sign-in needs the Supabase backend.')
  }

  async signOut(): Promise<void> {
    removeKey(SESSION)
    this.emit(null)
  }
}
