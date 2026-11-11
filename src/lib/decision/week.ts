import { localParts } from '@/lib/time'

/**
 * The Monday (YYYY-MM-DD) of the week containing `now`, in Belgrade time.
 * Weeks run Monday to Sunday, so the veto resets at Monday 00:00 local time,
 * including across the daylight-saving changes.
 */
export function weekStart(now: Date): string {
  const p = localParts(now)
  const monday = new Date(Date.UTC(p.year, p.month - 1, p.day - p.weekday))
  return monday.toISOString().slice(0, 10)
}
