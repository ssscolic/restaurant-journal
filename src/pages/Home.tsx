import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { brand } from '@/config/brand'
import { BudgetCard } from '@/features/budget/BudgetCard'
import { CheckInPrompt } from '@/features/checkin/CheckInPrompt'
import { ActiveSessionCard } from '@/features/decide/ActiveSessionCard'
import { InviteCard } from '@/features/partner/InviteCard'
import { useServices } from '@/hooks/services'
import { useSession } from '@/hooks/session'

export default function Home() {
  const { t } = useTranslation()
  const { restaurants } = useServices()
  const { couple } = useSession()
  const [count, setCount] = useState<number | null>(null)

  useEffect(() => {
    let active = true
    void restaurants.list().then((all) => active && setCount(all.length))
    return () => {
      active = false
    }
  }, [restaurants])

  if (!couple) return null

  return (
    <div className="flex flex-col gap-6 pt-4">
      <h1 className="text-3xl">{t('home.greeting', { name: couple.ownerName })}</h1>

      <ActiveSessionCard />
      <CheckInPrompt />

      <section className="flex flex-col gap-4 rounded-3xl border border-line bg-white p-6">
        <h2 className="text-xl">{t('home.emptyTitle')}</h2>
        <p className="text-muted">{t('home.emptyBody', { partner: couple.partner.displayName })}</p>
        <Link
          to="/decide"
          className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-clay px-5 font-medium text-white hover:bg-clay-dark"
        >
          {t('home.startSession')}
        </Link>
        <Link
          to="/list"
          className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-line px-5 font-medium text-ink hover:bg-sand"
        >
          {t('home.addPlace')}
        </Link>
      </section>

      <BudgetCard />

      <Link
        to="/log"
        className="inline-flex min-h-12 items-center justify-between rounded-2xl border border-line bg-white px-5 font-medium hover:bg-sand"
      >
        <span>{t('home.log')}</span>
        <span aria-hidden="true" className="text-muted">›</span>
      </Link>

      <InviteCard />

      {count !== null ? (
        <p className="text-sm text-muted">
          {t('home.catalogue', { count, city: brand.launchCity })}
        </p>
      ) : null}
    </div>
  )
}
