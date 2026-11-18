/** Lowercase ASCII slug; folds Serbian Latin diacritics (đ, č, ć, š, ž). */
export function slugify(input: string): string {
  return input
    .replaceAll(/đ/gi, 'dj')
    .normalize('NFD')
    .replaceAll(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '')
}

export function newId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2) + Date.now().toString(36)
  return `${prefix}_${rand}`
}

/** "€", "€€", "€€€", or an empty string when the price is unknown. */
export function priceLabel(level: number | null): string {
  if (level === null) return ''
  return '€'.repeat(Math.min(Math.max(level, 1), 3))
}

/** "ana.test@example.com" -> "Ana": a friendly first name guess from an email address. */
export function nameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? ''
  const word = local.split(/[._-]/)[0] ?? ''
  return word ? word.charAt(0).toUpperCase() + word.slice(1) : ''
}
