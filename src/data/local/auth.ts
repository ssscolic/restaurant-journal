import type { AuthProvider, User } from '@/domain/types'
import type { AuthService } from '../ports'
import { newId } from '@/lib/utils'
import { readJson, removeKey, writeJson } from './storage'

const KEY = 'session'

function nameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? ''
  const word = local.split(/[._-]/)[0] ?? ''
  return word ? word.charAt(0).toUpperCase() + word.slice(1) : ''
}

/**
 * Front-end-only stand-in for Supabase Auth. It "signs in" instantly and keeps
 * the user on this device. User ids are derived from the email so signing in
 * again with the same address returns the same account.
 */
export class LocalAuthService implements AuthService {
  private listeners = new Set<(user: User | null) => void>()

  private emit(user: User | null) {
    for (const l of this.listeners) l(user)
  }

  async getUser(): Promise<User | null> {
    return readJson<User | null>(KEY, null)
  }

  onChange(listener: (user: User | null) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  async signInWithEmail(email: string): Promise<void> {
    const normalized = email.trim().toLowerCase()
    const user: User = {
      id: `user_${normalized.replaceAll(/[^a-z0-9]/g, '_') || newId('anon')}`,
      email: normalized,
      displayName: nameFromEmail(normalized),
    }
    writeJson(KEY, user)
    this.emit(user)
  }

  async signInWithProvider(_provider: AuthProvider): Promise<void> {
    throw new Error('Social sign-in needs the Supabase backend.')
  }

  async signOut(): Promise<void> {
    removeKey(KEY)
    this.emit(null)
  }
}
