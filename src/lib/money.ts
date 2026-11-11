import { maxMealSpendRsd } from '@/config/budget'

/** "4.500 RSD" or "4,500 RSD" depending on the language. */
export function formatRsd(amount: number, language: string): string {
  return `${new Intl.NumberFormat(language === 'sr-Latn' ? 'sr-Latn' : 'en').format(Math.round(amount))} RSD`
}

/**
 * Reads an amount typed by a person: "4500", "4.500", "4,500", "4 500 RSD", "4500.50".
 * Returns null for an empty field and 'invalid' for anything that isn't a sensible amount.
 * Whole dinars only.
 */
export function parseAmount(input: string): number | null | 'invalid' {
  const text = input
    .replaceAll(/rsd|din\.?|дин/gi, '')
    .replaceAll(/\s+/g, '')
    .trim()
  if (text === '') return null
  if (!/^\d[\d.,]*$/.test(text)) return 'invalid'

  // "4.500" / "4,500" / "1.234.567": the separator groups thousands.
  const grouped = /^\d{1,3}([.,]\d{3})+$/.test(text)
  const normalized = grouped ? text.replaceAll(/[.,]/g, '') : text.replace(',', '.')
  if ((normalized.match(/\./g) ?? []).length > 1) return 'invalid'

  const value = Number(normalized)
  if (!Number.isFinite(value) || value < 0 || value > maxMealSpendRsd) return 'invalid'
  return Math.round(value)
}
