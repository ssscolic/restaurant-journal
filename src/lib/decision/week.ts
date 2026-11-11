import { decision } from '@/config/decision'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: decision.timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
})

/**
 * The Monday (YYYY-MM-DD) of the week containing `now`, in Belgrade time.
 * Weeks run Monday to Sunday, so the veto resets at Monday 00:00 local time,
 * including across the daylight-saving changes.
 */
export function weekStart(now: Date): string {
  const parts: Record<string, string> = {}
  for (const p of formatter.formatToParts(now)) parts[p.type] = p.value
  const offset = WEEKDAYS.indexOf(parts.weekday ?? '')
  const monday = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) - offset))
  return monday.toISOString().slice(0, 10)
}
