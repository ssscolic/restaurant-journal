/** Splits a comma-separated list of emails into lowercase, trimmed, non-empty addresses. */
export function parseAdminEmails(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
}

/**
 * Whether this email may open the metrics page.
 *
 * - With VITE_ADMIN_EMAILS set: only those emails.
 * - Without it: anyone signed in during local development, nobody in production.
 *
 * This is a convenience for the front end only. Anything in a browser bundle
 * can be bypassed, so when the backend is added the same rule MUST be enforced
 * on the server (the events table must only be readable by an admin role).
 */
export function isAdmin(
  email: string | null | undefined,
  rawList: string | undefined,
  isDev: boolean,
): boolean {
  if (!email) return false
  const list = parseAdminEmails(rawList)
  if (list.length === 0) return isDev
  return list.includes(email.trim().toLowerCase())
}

/** isAdmin with this build's environment. */
export function isAdminHere(email: string | null | undefined): boolean {
  return isAdmin(email, import.meta.env.VITE_ADMIN_EMAILS, import.meta.env.DEV)
}
