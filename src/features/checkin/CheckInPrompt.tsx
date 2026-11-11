import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Restaurant } from '@/domain/types'
import { useListScope } from '@/features/list/scope'
import { useServices } from '@/hooks/services'
import { usePendingCheckIn } from './hooks'

/** "How was X?" the morning after a decision. Renders nothing when no meal is waiting. */
export function CheckInPrompt() {
  const { t } = useTranslation()
  const { restaurants } = useServices()
  const scope = useListScope()
  const pending = usePendingCheckIn(scope.coupleId)
  const [place, setPlace] = useState<Restaurant | null>(null)
  const restaurantId = pending?.decidedRestaurantId ?? null

  useEffect(() => {
    if (!restaurantId) return
    let active = true
    void restaurants.getById(restaurantId).then((r) => active && setPlace(r))
    return () => {
      active = false
    }
  }, [restaurants, restaurantId])

  if (!pending || !place || place.id !== restaurantId) return null

  return (
    <Link
      to={`${scope.checkInPath}/${pending.id}`}
      className="flex flex-col gap-1 rounded-3xl border border-saffron bg-white p-6 hover:bg-sand"
    >
      <span className="text-sm font-medium text-muted">{t('checkin.prompt.eyebrow')}</span>
      <span className="font-display text-2xl">{t('checkin.prompt.title', { name: place.name })}</span>
      <span className="text-muted">{t('checkin.prompt.body')}</span>
      <span className="mt-2 font-medium text-clay underline underline-offset-2">
        {t('checkin.prompt.cta')}
      </span>
    </Link>
  )
}
