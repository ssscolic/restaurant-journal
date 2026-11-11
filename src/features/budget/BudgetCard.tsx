import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useCheckIns } from '@/features/checkin/hooks'
import { budgetStatus } from '@/lib/budget'
import { formatRsd } from '@/lib/money'
import { useSession } from '@/hooks/session'

/**
 * This month's eating-out total, from the amounts entered at check-in.
 * Deliberately calm: going past the plan is just a number, never a warning.
 */
export function BudgetCard() {
  const { t, i18n } = useTranslation()
  const { couple } = useSession()
  const { checkIns } = useCheckIns(couple?.id ?? '')
  const [now] = useState(() => new Date())

  if (!couple || checkIns === null) return null
  const status = budgetStatus(couple.monthlyBudget, checkIns, now)

  if (!status) {
    return (
      <Link
        to="/settings"
        className="rounded-2xl border border-dashed border-line px-5 py-4 text-muted hover:bg-sand"
      >
        {t('budget.setPrompt')}
      </Link>
    )
  }

  const fmt = (n: number) => formatRsd(n, i18n.language)
  const share = Math.min(100, Math.round((status.spent / status.budget) * 100))

  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-line bg-white p-6" aria-labelledby="budget-title">
      <h2 id="budget-title" className="text-xl">{t('budget.title')}</h2>
      <p className="text-lg">
        {t('budget.spentOf', { spent: fmt(status.spent), budget: fmt(status.budget) })}
      </p>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={share}
        aria-label={t('budget.title')}
        className="h-3 overflow-hidden rounded-full bg-sand"
      >
        <div
          className={`h-full rounded-full ${status.above > 0 ? 'bg-saffron' : 'bg-olive'}`}
          style={{ width: `${share}%` }}
        />
      </div>
      <p className="text-muted">
        {status.above > 0
          ? t('budget.above', { amount: fmt(status.above) })
          : t('budget.left', { amount: fmt(status.left) })}
      </p>
      <p className="text-xs text-muted">{t('budget.note')}</p>
    </section>
  )
}
