import { readJson, removeKey, writeJson } from '@/data/local/storage'

/**
 * Remembers the partner's link on this device so later visits open straight
 * to their view. With the real backend this becomes an httpOnly cookie set by
 * the server after it validates the token.
 */
const KEY = 'partner_token'

export function getSavedPartnerToken(): string | null {
  return readJson<string | null>(KEY, null)
}

export function savePartnerToken(token: string): void {
  writeJson(KEY, token)
}

export function forgetPartnerToken(): void {
  removeKey(KEY)
}
