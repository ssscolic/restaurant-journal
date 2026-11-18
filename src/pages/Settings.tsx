import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { BudgetSettings } from '@/features/budget/BudgetSettings'
import { LOCALES, setLocale } from '@/i18n'
import type { Locale } from '@/domain/types'
import { useServices } from '@/hooks/services'
import { useSession } from '@/hooks/session'
import { isAdminHere } from '@/lib/admin'

export default function Settings() {
  const { t, i18n } = useTranslation()
  const { auth, resetDemoData, devTools } = useServices()
  const { user, couple } = useSession()
  const [backdated, setBackdated] = useState<'done' | 'none' | null>(null)

  const label = (l: Locale) => (l === 'en' ? t('settings.english') : t('settings.serbian'))

  return (
    <div className="flex flex-col gap-8 pt-4">
      <h1 className="text-3xl">{t('settings.title')}</h1>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg">{t('settings.language')}</h2>
        <div role="radiogroup" aria-label={t('settings.language')} className="flex gap-2">
          {LOCALES.map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={i18n.language === l}
              onClick={() => setLocale(l)}
              className={`min-h-12 flex-1 rounded-2xl border px-3 text-base font-medium ${
                i18n.language === l
                  ? 'border-clay bg-clay text-white'
                  : 'border-line bg-white text-ink hover:bg-sand'
              }`}
            >
              {label(l)}
            </button>
          ))}
        </div>
      </section>

      <BudgetSettings />

      <section className="flex flex-col gap-3">
        {user ? <p className="text-muted">{t('settings.account', { email: user.email })}</p> : null}
        <Button variant="secondary" onClick={() => void auth.signOut()}>
          {t('settings.signOut')}
        </Button>
      </section>

      {isAdminHere(user?.email) ? (
        <Link
          to="/admin/metrics"
          className="inline-flex min-h-12 items-center justify-between rounded-2xl border border-line bg-white px-5 font-medium hover:bg-sand"
        >
          <span>{t('metrics.link')}</span>
          <span aria-hidden="true" className="text-muted">›</span>
        </Link>
      ) : null}

      {devTools && couple ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg">{t('settings.testing')}</h2>
          <Button
            variant="secondary"
            onClick={() =>
              void devTools.backdateLatestDecision(couple.id).then((ok) => setBackdated(ok ? 'done' : 'none'))
            }
          >
            {t('settings.backdate')}
          </Button>
          <p role="status" className="min-h-5 text-sm text-muted">
            {backdated === 'done' ? t('settings.backdateDone') : backdated === 'none' ? t('settings.backdateNone') : ''}
          </p>
        </section>
      ) : null}

      {resetDemoData ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg">{t('settings.demoData')}</h2>
          <p className="text-sm text-muted">{t('settings.demoDataBody')}</p>
          <Button
            variant="ghost"
            onClick={() => {
              if (window.confirm(t('settings.resetConfirm'))) resetDemoData()
            }}
          >
            {t('settings.reset')}
          </Button>
        </section>
      ) : null}
    </div>
  )
}
