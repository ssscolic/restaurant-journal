import { useTranslation } from 'react-i18next'
import type { Locale } from '@/domain/types'
import { LOCALES, setLocale } from '@/i18n'

const short = (l: Locale) => (l === 'en' ? 'EN' : 'SR')

/** A compact EN | SR toggle for screens that don't have Settings (welcome, partner, public guide). */
export function LanguageSwitch() {
  const { t, i18n } = useTranslation()
  return (
    <div role="radiogroup" aria-label={t('settings.language')} className="flex rounded-full bg-sand p-1">
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={i18n.language === l}
          onClick={() => setLocale(l)}
          className={`min-h-11 min-w-12 rounded-full px-3 text-sm font-medium ${
            i18n.language === l ? 'bg-white shadow-sm' : 'text-muted'
          }`}
        >
          {short(l)}
        </button>
      ))}
    </div>
  )
}
