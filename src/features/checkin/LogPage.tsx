import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { CheckIn, Restaurant } from '@/domain/types'
import { useListScope } from '@/features/list/scope'
import { useServices } from '@/hooks/services'
import { formatRsd } from '@/lib/money'
import { priceLabel } from '@/lib/utils'
import { useCheckIns } from './hooks'

const badgeStyle: Record<'yes' | 'occasion' | 'no', string> = {
  yes: 'bg-olive text-white',
  occasion: 'bg-saffron text-ink',
  no: 'bg-sand text-muted',
}

function formatVisit(visitedOn: string, language: string): string {
  const date = new Date(`${visitedOn}T12:00:00Z`)
  return new Intl.DateTimeFormat(language === 'sr-Latn' ? 'sr-Latn' : 'en', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

/** Where we've been: the couple's log of meals and answers. */
export default function LogPage() {
  const { t, i18n } = useTranslation()
  const { restaurants } = useServices()
  const scope = useListScope()
  const { checkIns } = useCheckIns(scope.coupleId)
  const [places, setPlaces] = useState<Map<string, Restaurant>>(new Map())

  const visits = (checkIns ?? []).filter((c): c is CheckIn & { verdict: 'yes' | 'occasion' | 'no' } => c.verdict !== null)
  const idsKey = [...new Set(visits.map((c) => c.restaurantId))].join('|')

  useEffect(() => {
    if (!idsKey) return
    let active = true
    void Promise.all(idsKey.split('|').map((id) => restaurants.getById(id))).then((found) => {
      if (active) setPlaces(new Map(found.flatMap((r) => (r ? [[r.id, r] as const] : []))))
    })
    return () => {
      active = false
    }
  }, [restaurants, idsKey])

  return (
    <div className="flex flex-col gap-5 pt-4">
      <div>
        <h1 className="text-3xl">{t('log.title')}</h1>
        {checkIns ? <p className="text-sm text-muted">{t('log.count', { count: visits.length })}</p> : null}
      </div>

      {checkIns === null ? (
        <p role="status" className="text-muted">{t('common.loading')}</p>
      ) : visits.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-line bg-white/60 p-6">
          <p className="text-muted">{t('log.empty')}</p>
        </section>
      ) : (
        <ul className="flex flex-col gap-4">
          {visits.map((c) => {
            const place = places.get(c.restaurantId)
            const meta = place
              ? [place.neighborhood, place.cuisine, priceLabel(place.priceLevel)].filter(Boolean).join(' · ')
              : ''
            return (
              <li key={c.id} className="flex flex-col gap-3 rounded-3xl border border-line bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-xl leading-snug">{place?.name ?? '…'}</h2>
                    {meta ? <p className="text-sm text-muted">{meta}</p> : null}
                    <p className="text-sm text-muted">{formatVisit(c.visitedOn, i18n.language)}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-medium ${badgeStyle[c.verdict]}`}>
                    {t(`checkin.verdicts.${c.verdict}`)}
                  </span>
                </div>
                {c.occasionTags.length > 0 ? (
                  <ul className="flex flex-wrap gap-2" aria-label={t('checkin.occasions')}>
                    {c.occasionTags.map((id) => (
                      <li key={id} className="rounded-full bg-sand px-3 py-1 text-sm">
                        {t(`occasions.${id}`)}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {c.dishNotes ? <p>{c.dishNotes}</p> : null}
                <div className="flex items-center justify-between gap-3 text-sm text-muted">
                  <span>
                    {c.amountSpent !== null ? t('log.spent', { amount: formatRsd(c.amountSpent, i18n.language) }) : ''}
                  </span>
                  <Link
                    to={`${scope.checkInPath}/${c.sessionId}`}
                    className="inline-flex min-h-11 min-w-11 items-center justify-end font-medium text-clay underline underline-offset-2"
                  >
                    {t('log.edit')}
                  </Link>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
