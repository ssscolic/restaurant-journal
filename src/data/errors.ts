export type AuthFailureKind =
  /** Wrong email or password. Deliberately does not say which. */
  | 'invalid_credentials'
  /** Tried to create an account for an email that already has one. */
  | 'user_exists'
  /** The backend refused the password (too short, or too common). */
  | 'weak_password'
  /** The account exists but its email hasn't been confirmed yet. */
  | 'email_not_confirmed'
  /** Too many attempts or emails were requested. */
  | 'rate_limited'
  /** This email can't receive messages yet (the project's email sending isn't open to everyone). */
  | 'email_not_allowed'
  /** The sign-in method isn't switched on in the backend. */
  | 'provider_disabled'
  | 'failed'

/** A sign-in problem the screen can explain in the person's language. */
export class AuthFailure extends Error {
  readonly kind: AuthFailureKind
  constructor(kind: AuthFailureKind, message?: string) {
    super(message ?? kind)
    this.name = 'AuthFailure'
    this.kind = kind
  }
}

/** A failed request to the backend, with the database/API error code when there is one. */
export class BackendError extends Error {
  readonly code: string | undefined
  constructor(message: string, code?: string) {
    super(message)
    this.name = 'BackendError'
    this.code = code
  }
}

interface SupabaseResult {
  data: unknown
  error: { message: string; code?: string } | null
}

/** Returns the data of a Supabase response, or throws a BackendError. */
export function unwrap<R extends SupabaseResult>(result: R): NonNullable<R['data']> {
  if (result.error) throw new BackendError(result.error.message, result.error.code)
  if (result.data === null || result.data === undefined) {
    throw new BackendError('The backend returned no data')
  }
  return result.data as NonNullable<R['data']>
}

/** Postgres "unique violation": the row already exists. */
export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof BackendError && error.code === '23505'
