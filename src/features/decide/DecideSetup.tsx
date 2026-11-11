import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { decision } from '@/config/decision'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import type { CheckIn, PriceLevel, Restaurant } from '@/domain/types'
import { useListScope } from '@/features/list/scope'
import { useServices } from '@/hooks/services'
import { budgetBoost, budgetStatus } from '@/lib/budget'
import { placeHistory } from '@/lib/checkin/history'
import { buildCandidates, eligiblePlaces } from '@/lib/decision/candidates'
import { formatRsd } from '@/lib/money'
import { EMPTY_FILTERS, type Mood, type SessionFilters } from '@/lib/decision/types'
import { priceLabel } from '@/lib/utils'
import { useSession } from '@/hooks/session'
import { ActiveSessionCard } from './ActiveSessionCard'

const MOODS: Mood[] = ['light', 'hearty', 'new']
const PRICES: PriceLevel[] = [1, 2, 3]
const DISTANCES = [1, 3, 5]

const toggle = <T,>(list: T[], item: T): T[] =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item]

const uniqueSorted = (xs: string[]) =>
  [...new Set(xs.filter(Boolean))].sort((a, b) => a.localeCompare(b))

/** Filters for tonight, then start. The couple's want-to-try places are offered first. */
export default function DecideSetup() {
  const { t, i18n } = useTranslation()
  const { restaurants, wishlist, sessions, checkIns } = useServices()
  const { couple } = useSession()
  const scope = useListScope()
  const navigate = useNavigate()

  const [all, setAll] = useState<Restaurant[] | null>(null)
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set())
  const [log, setLog] = useState<CheckIn[]>([])
  const [now] = useState(() => new Date())
  const [filters, setFilters] = useState<SessionFilters>(EMPTY_FILTERS)
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void restaurants.list().then(setAll)
    void wishlist.list(scope.coupleId).then((items) => setWishlistIds(new Set(items.map((i) => i.restaurantId))))
    void checkIns.listForCouple(scope.coupleId).then(setLog)
  }, [restaurants, wishlist, checkIns, scope.coupleId])

  const history = useMemo(() => placeHistory(log), [log])
  const budget = useMemo(
    () => budgetStatus(couple?.monthlyBudget ?? null, log, now),
    [couple?.monthlyBudget, log, now],
  )

  const neighborhoods = useMemo(() => uniqueSorted((all ?? []).map((r) => r.neighborhood)), [all])
  const cuisines = useMemo(() => uniqueSorted((all ?? []).map((r) => r.cuisine)), [all])
  const matching = useMemo(
    () => eligiblePlaces(all ?? [], filters, history.visitedIds, history.excludeIds).length,
    [all, filters, history],
  )
  const enough = matching >= decision.minCandidates

  function setDistance(km: number | null) {
    setLocationError(false)
    if (km === null) {
      setFilters((f) => ({ ...f, maxKm: null }))
      return
    }
    if (filters.origin) {
      setFilters((f) => ({ ...f, maxKm: km }))
      return
    }
    if (!('geolocation' in navigator)) {
      setLocationError(true)
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        setFilters((f) => ({
          ...f,
          maxKm: km,
          origin: { lat: pos.coords.latitude, lng: pos.coords.longitude },
        }))
      },
      () => {
        setLocating(false)
        setLocationError(true)
      },
      { timeout: 8000, maximumAge: 300_000 },
    )
  }

  async function start() {
    if (!all || !enough) return
    setBusy(true)
    try {
      const picked = buildCandidates({
        restaurants: all,
        wishlistIds,
        goBackIds: history.goBackIds,
        visitedIds: history.visitedIds,
        excludeIds: history.excludeIds,
        filters,
        seed: `${scope.coupleId}:${Date.now()}`,
        budgetBoost: budgetBoost(budget),
      })
      const view = await sessions.create({
        coupleId: scope.coupleId,
        filters,
        candidateIds: picked.map((r) => r.id),
      })
      navigate(`${scope.decidePath}/${view.id}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-6 pt-4">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl">{t('decide.title')}</h1>
        <p className="text-muted">{t('decide.setup.subtitle')}</p>
      </div>

      <ActiveSessionCard />

      {budget && scope.actor === 'owner' ? (
        <p className="rounded-2xl bg-sand px-4 py-3 text-sm text-muted">
          {t('budget.decideNote', { left: formatRsd(budget.left, i18n.language) })}
        </p>
      ) : null}

      <section className="flex flex-col gap-3" aria-labelledby="f-mood">
        <h2 id="f-mood" className="text-lg">{t('decide.filters.mood')}</h2>
        <div className="flex flex-wrap gap-2">
          {MOODS.map((m) => (
            <Chip
              key={m}
              selected={filters.mood === m}
              onClick={() => setFilters((f) => ({ ...f, mood: f.mood === m ? null : m }))}
            >
              {t(`decide.filters.moods.${m}`)}
            </Chip>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="f-budget">
        <h2 id="f-budget" className="text-lg">{t('decide.filters.budget')}</h2>
        <div className="flex flex-wrap gap-2">
          {PRICES.map((p) => (
            <Chip
              key={p}
              selected={filters.priceLevels.includes(p)}
              onClick={() => setFilters((f) => ({ ...f, priceLevels: toggle(f.priceLevels, p) }))}
            >
              {priceLabel(p)}
            </Chip>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="f-area">
        <h2 id="f-area" className="text-lg">{t('decide.filters.area')}</h2>
        <div className="flex flex-wrap gap-2">
          {neighborhoods.map((n) => (
            <Chip
              key={n}
              selected={filters.neighborhoods.includes(n)}
              onClick={() => setFilters((f) => ({ ...f, neighborhoods: toggle(f.neighborhoods, n) }))}
            >
              {n}
            </Chip>
          ))}
        </div>
        <p className="text-sm text-muted">{t('decide.filters.anyHint')}</p>
      </section>

      <details className="rounded-2xl border border-line bg-white px-4 py-3">
        <summary className="min-h-11 cursor-pointer py-2 text-lg font-medium">
          {t('decide.filters.more')}
        </summary>
        <div className="flex flex-col gap-6 pt-3 pb-2">
          <section className="flex flex-col gap-3" aria-labelledby="f-cuisine">
            <h3 id="f-cuisine" className="text-base">{t('decide.filters.cuisine')}</h3>
            <div className="flex flex-wrap gap-2">
              {cuisines.map((c) => (
                <Chip
                  key={c}
                  selected={filters.cuisines.includes(c)}
                  onClick={() => setFilters((f) => ({ ...f, cuisines: toggle(f.cuisines, c) }))}
                >
                  {c}
                </Chip>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-3" aria-labelledby="f-distance">
            <h3 id="f-distance" className="text-base">{t('decide.filters.distance')}</h3>
            <div className="flex flex-wrap gap-2">
              <Chip selected={filters.maxKm === null} onClick={() => setDistance(null)}>
                {t('decide.filters.anywhere')}
              </Chip>
              {DISTANCES.map((km) => (
                <Chip
                  key={km}
                  selected={filters.maxKm === km}
                  disabled={locating}
                  onClick={() => setDistance(km)}
                >
                  {t('decide.filters.nearMe', { km })}
                </Chip>
              ))}
            </div>
            {locating ? <p role="status" className="text-sm text-muted">{t('decide.filters.locating')}</p> : null}
            {locationError ? (
              <p role="alert" className="text-sm text-clay-dark">{t('decide.filters.locationDenied')}</p>
            ) : null}
          </section>
        </div>
      </details>

      <div className="flex flex-col gap-3">
        <p role="status" className={`text-sm ${enough ? 'text-muted' : 'text-clay-dark'}`}>
          {all === null
            ? t('common.loading')
            : enough
              ? t('decide.matchCount', { count: matching })
              : t('decide.tooFew', { min: decision.minCandidates })}
        </p>
        <Button disabled={!enough || busy} onClick={() => void start()}>
          {t('decide.start')}
        </Button>
      </div>
    </div>
  )
}
