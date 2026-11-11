import { decision } from '@/config/decision'

const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: decision.timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  hourCycle: 'h23',
})

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export interface LocalParts {
  year: number
  /** 1-12 */
  month: number
  day: number
  /** 0 = Monday ... 6 = Sunday */
  weekday: number
  /** 0-23 */
  hour: number
}

/** The wall-clock date and time in Belgrade for an instant. */
export function localParts(date: Date): LocalParts {
  const parts: Record<string, string> = {}
  for (const p of formatter.formatToParts(date)) parts[p.type] = p.value
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    weekday: WEEKDAYS.indexOf(parts.weekday ?? ''),
    hour: Number(parts.hour) % 24,
  }
}

const pad = (n: number) => String(n).padStart(2, '0')

/** The Belgrade calendar date as YYYY-MM-DD. */
export function localDateString(date: Date): string {
  const p = localParts(date)
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`
}

/** The Belgrade calendar month as YYYY-MM. */
export function localMonthKey(date: Date): string {
  const p = localParts(date)
  return `${p.year}-${pad(p.month)}`
}

/** Whole days since 1970-01-01 of the Belgrade calendar date, so dates can be subtracted. */
export function localDayNumber(date: Date): number {
  const p = localParts(date)
  return Math.round(Date.UTC(p.year, p.month - 1, p.day) / 86_400_000)
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}
