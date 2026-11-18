import type { User as SupabaseUser } from '@supabase/supabase-js'
import type { AuthProvider, User } from '@/domain/types'
import { nameFromEmail } from '@/lib/utils'
import { AuthFailure } from '../errors'
import type { AuthService, SignUpResult } from '../ports'
import type { Client } from './client'

/** The app's view of a signed-in person. Anyone without an email address is not supported. */
export function toUser(user: SupabaseUser | null | undefined): User | null {
  if (!user?.email) return null
  const meta = user.user_metadata as { full_name?: unknown; name?: unknown } | undefined
  const fromProvider = [meta?.full_name, meta?.name].find(
    (v): v is string => typeof v === 'string' && v.trim() !== '',
  )
  return {
    id: user.id,
    email: user.email,
    displayName: fromProvider?.trim() || nameFromEmail(user.email),
  }
}

/** Turns an error from Supabase Auth into something the sign-in screen can explain. */
export function toAuthFailure(error: { message: string; code?: string; status?: number }): AuthFailure {
  const code = error.code ?? ''
  if (code === 'invalid_credentials') return new AuthFailure('invalid_credentials', error.message)
  if (code === 'user_already_exists' || code === 'email_exists') return new AuthFailure('user_exists', error.message)
  if (code === 'weak_password') return new AuthFailure('weak_password', error.message)
  if (code === 'email_not_confirmed') return new AuthFailure('email_not_confirmed', error.message)
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || error.status === 429) {
    return new AuthFailure('rate_limited', error.message)
  }
  if (code === 'email_address_not_authorized') return new AuthFailure('email_not_allowed', error.message)
  if (code === 'provider_disabled' || /provider is not enabled/i.test(error.message)) {
    return new AuthFailure('provider_disabled', error.message)
  }
  return new AuthFailure('failed', error.message)
}

/** Sign-in with Supabase Auth: email and password (with password reset), and Google. */
export class SupabaseAuthService implements AuthService {
  private client: Client
  private config: { url: string; key: string }
  private fetchImpl: typeof fetch

  // A wrapper, not `fetch` itself: calling the browser's fetch as a method of this object throws
  // "Illegal invocation", which the error handling below would silently treat as "enabled".
  constructor(
    client: Client,
    config: { url: string; key: string },
    fetchImpl: typeof fetch = (input, init) => fetch(input, init),
  ) {
    this.client = client
    this.config = config
    this.fetchImpl = fetchImpl
  }

  /**
   * Whether Google sign-in is switched on for the project, from its public settings. Checked first
   * because asking a disabled provider sends the browser to a raw error page. If the check itself
   * fails, let the real sign-in attempt decide.
   */
  private async googleEnabled(): Promise<boolean> {
    try {
      const response = await this.fetchImpl(`${this.config.url}/auth/v1/settings`, {
        headers: { apikey: this.config.key },
      })
      if (!response.ok) return true
      const body = (await response.json()) as { external?: Record<string, boolean> }
      return body.external?.google === true
    } catch {
      return true
    }
  }

  async getUser(): Promise<User | null> {
    // Also finishes a sign-in from a link (confirmation or password reset): it waits for the code in the URL.
    const { data, error } = await this.client.auth.getSession()
    if (error) throw toAuthFailure(error)
    return toUser(data.session?.user)
  }

  onChange(listener: (user: User | null) => void): () => void {
    const { data } = this.client.auth.onAuthStateChange((_event, session) => {
      // Deferred on purpose: calling Supabase again from inside this callback can deadlock.
      setTimeout(() => listener(toUser(session?.user)), 0)
    })
    return () => data.subscription.unsubscribe()
  }

  async signUp(email: string, password: string): Promise<SignUpResult> {
    const { data, error } = await this.client.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      // Only used if the project requires the email to be confirmed: where the link brings them back.
      options: { emailRedirectTo: `${window.location.origin}/` },
    })
    if (error) throw toAuthFailure(error)
    // With confirmation required, an already-registered address comes back as a user with no
    // identities (so the response doesn't reveal who has an account). Say so, rather than
    // telling them to wait for an email that will never arrive.
    if (data.user && data.user.identities?.length === 0) throw new AuthFailure('user_exists')
    return data.session ? 'signed_in' : 'confirmation_required'
  }

  async signInWithPassword(email: string, password: string): Promise<void> {
    const { error } = await this.client.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })
    if (error) throw toAuthFailure(error)
  }

  async requestPasswordReset(email: string): Promise<void> {
    const { error } = await this.client.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) throw toAuthFailure(error)
  }

  async updatePassword(newPassword: string): Promise<void> {
    const { error } = await this.client.auth.updateUser({ password: newPassword })
    if (error) throw toAuthFailure(error)
  }

  async signInWithProvider(provider: AuthProvider): Promise<void> {
    if (provider !== 'google') throw new AuthFailure('provider_disabled', `${provider} sign-in is not enabled`)
    if (!(await this.googleEnabled())) throw new AuthFailure('provider_disabled', 'Google sign-in is not enabled')
    const { error } = await this.client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/` },
    })
    if (error) throw toAuthFailure(error)
  }

  async signOut(): Promise<void> {
    const { error } = await this.client.auth.signOut()
    if (error) throw toAuthFailure(error)
  }
}
