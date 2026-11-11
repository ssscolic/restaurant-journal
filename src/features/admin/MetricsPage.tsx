import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useLiveRefresh } from '@/features/decide/hooks'
import { useServices } from '@/hooks/services'
import { useSession } from '@/hooks/session'
import { isAdminHere } from '@/lib/admin'
import { computeMetrics, type MetricsSummary } from '@/lib/metrics'

const pct = (n: number | null) => (n === null ? '–' : `${n}%`)

function formatWeek(weekStart: string, language: string): string {
  return new Intl.DateTimeFormat(language === 'sr-Latn' ? 'sr-Latn' : 'en', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${weekStart}T12:00:00Z`))
}

/** How couples are actually using the app. Admin only. */
export default function MetricsPage() {
  const { t, i18n } = useTranslation()
  const { events } = useServices()
  const { user } = useSession()
  const [summary, setSummary] = useState<MetricsSummary | null>(null)
  const [eventCount, setEventCount] = useState(0)

  const refresh = useCallback(async () => {
    const all = await events.list()
    setEventCount(all.length)
    setSummary(computeMetrics(all, new Date()))
  }, [events])
  useLiveRefresh(refresh, 10_000)

  if (!isAdminHere(user?.email)) {
    return (
      <div className="flex flex-col gap-3 pt-4">
        <h1 className="text-3xl">{t('metrics.deniedTitle')}</h1>
        <p className="text-muted">{t('metrics.deniedBody')}</p>
        <Link to="/" className="font-medium text-clay underline underline-offset-2">{t('decided.back')}</Link>
      </div>
    )
  }

  if (!summary) return <p role="status" className="pt-4 text-muted">{t('common.loading')}</p>

  const [current] = summary.weeks
  const maxActive = Math.max(1, ...summary.weeks.map((w) => w.activeCouples))
  const seconds = summary.medianSecondsToDecision

  return (
    <div className="flex flex-col gap-6 pt-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl">{t('metrics.title')}</h1>
        <p className="text-sm text-muted">{t('metrics.localNote', { count: eventCount })}</p>
      </div>

      <section className="grid grid-cols-2 gap-3" aria-label={t('metrics.thisWeek')}>
        {[
          { label: t('metrics.activeCouples'), value: String(current?.activeCouples ?? 0) },
          { label: t('metrics.decisionRate'), value: pct(current?.decisionRatePct ?? null) },
          { label: t('metrics.medianTime'), value: seconds === null ? '–' : t('metrics.seconds', { count: Math.round(seconds) }) },
          { label: t('metrics.within60'), value: pct(summary.decidedWithin60sPct) },
        ].map((card) => (
          <div key={card.label} className="flex flex-col gap-1 rounded-3xl border border-line bg-white p-4">
            <span className="text-sm text-muted">{card.label}</span>
            <span className="font-display text-3xl">{card.value}</span>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="weekly-title">
        <h2 id="weekly-title" className="text-xl">{t('metrics.weeklyActive')}</h2>
        <ul className="flex flex-col gap-2">
          {summary.weeks.map((w) => (
            <li key={w.weekStart} className="flex items-center gap-3">
              <span className="w-16 shrink-0 text-sm text-muted">{formatWeek(w.weekStart, i18n.language)}</span>
              <span className="h-3 flex-1 overflow-hidden rounded-full bg-sand" aria-hidden="true">
                <span className="block h-full rounded-full bg-olive" style={{ width: `${(w.activeCouples / maxActive) * 100}%` }} />
              </span>
              <span className="w-6 shrink-0 text-right font-medium">{w.activeCouples}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="funnel-title">
        <h2 id="funnel-title" className="text-xl">{t('metrics.funnel')}</h2>
        <div className="-mx-5 overflow-x-auto px-5">
          <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
            <caption className="sr-only">{t('metrics.funnel')}</caption>
            <thead>
              <tr className="border-b border-line text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">{t('metrics.cols.week')}</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">{t('metrics.cols.started')}</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">{t('metrics.cols.joined')}</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">{t('metrics.cols.overlap')}</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">{t('metrics.cols.decided')}</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">{t('metrics.cols.rate')}</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">{t('metrics.cols.checkins')}</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">{t('metrics.cols.shared')}</th>
                <th scope="col" className="pl-2 py-2 text-right font-medium">{t('metrics.cols.views')}</th>
              </tr>
            </thead>
            <tbody>
              {summary.weeks.map((w) => (
                <tr key={w.weekStart} className="border-b border-line/60">
                  <th scope="row" className="py-2 pr-3 font-medium">{formatWeek(w.weekStart, i18n.language)}</th>
                  <td className="px-2 py-2 text-right">{w.sessionsStarted}</td>
                  <td className="px-2 py-2 text-right">{w.partnerJoined}</td>
                  <td className="px-2 py-2 text-right">{w.overlapFound}</td>
                  <td className="px-2 py-2 text-right">{w.sessionsDecided}</td>
                  <td className="px-2 py-2 text-right">{pct(w.decisionRatePct)}</td>
                  <td className="px-2 py-2 text-right">{w.checkIns}</td>
                  <td className="px-2 py-2 text-right">{w.guideShared}</td>
                  <td className="pl-2 py-2 text-right">{w.guideViews}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted">{t('metrics.definitions')}</p>
      </section>
    </div>
  )
}
