/** At least this many characters. (The backend also has its own minimum, which can be set higher.) */
export const PASSWORD_MIN = 8

/** The password hashing used by the backend (bcrypt) only reads the first 72 bytes, so longer ones are refused. */
export const PASSWORD_MAX_BYTES = 72

export type PasswordProblem = 'required' | 'too_short' | 'too_long'

/**
 * The checks done in the browser before anything is sent. Deliberately simple: length is
 * what matters (no "must contain a symbol" rules), and passwords are never trimmed, because
 * a space is a legitimate part of one.
 */
export function checkPassword(password: string): PasswordProblem | null {
  if (password === '') return 'required'
  if (password.length < PASSWORD_MIN) return 'too_short'
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) return 'too_long'
  return null
}
