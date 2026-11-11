import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { brand } from '@/config/brand'
import type { Locale } from '@/domain/types'
import { readJson, writeJson } from '@/data/local/storage'
import en from './locales/en.json'
import srLatn from './locales/sr-Latn.json'

export const LOCALES: Locale[] = ['en', 'sr-Latn']
const LOCALE_KEY = 'locale'

function initialLocale(): Locale {
  const saved = readJson<string>(LOCALE_KEY, 'en')
  return (LOCALES as string[]).includes(saved) ? (saved as Locale) : 'en'
}

void i18n.use(initReactI18next).init({
  lng: initialLocale(),
  fallbackLng: 'en',
  resources: { en: { translation: en }, 'sr-Latn': { translation: srLatn } },
  interpolation: {
    escapeValue: false,
    // {{appName}} and {{city}} are available in every string.
    defaultVariables: { appName: brand.name, city: brand.launchCity },
  },
})

export function setLocale(locale: Locale): void {
  writeJson(LOCALE_KEY, locale)
  void i18n.changeLanguage(locale)
  document.documentElement.lang = locale === 'sr-Latn' ? 'sr-Latn' : 'en'
}

document.documentElement.lang = i18n.language === 'sr-Latn' ? 'sr-Latn' : 'en'

export default i18n
