import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { TextField } from '@/components/ui/TextField'
import { OCCASION_IDS } from '@/config/occasions'
import type { CheckIn, Restaurant, Verdict } from '@/domain/types'
import { useListScope } from '@/features/list/scope'
import { useServices } from '@/hooks/services'
import type { DecisionSession } from '@/lib/decision/types'
import { parseAmount } from '@/lib/money'
import { localDateString } from '@/lib/time'
import { changeCheckIn, recordCheckIn } from './actions'

const VERDICTS: Verdict[] = ['yes', 'occasion', 'no']

type Load =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'ready'; session: DecisionSession; place: Restaurant; checkIn: CheckIn | null }

/**
 * "You went to X. Would you go back?" One tap saves the answer; everything
 * else (dishes, occasions, what you spent) is optional and comes after.
 * The same page edits an existing check-in.
 */
export default function CheckInPage() {
  const { t } = useTranslation()
  const { sessionId = '' } = useParams()
  const navigate = useNavigate()
  const services = useServices()
  const scope = useListScope()

  const [load, setLoad] = useState<Load>({ status: 'loading' })
  const [removedFromList, setRemovedFromList] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Details form
  const [dishNotes, setDishNotes] = useState('')
  const [amount, setAmount] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [amountError, setAmountError] = useState(false)

  useEffect(() => {
    let active = true
    void (async () => {
      const sessions = await services.sessions.listForCouple(scope.coupleId)
      const session = sessions.find((s) => s.id === sessionId)
      const place =
        session?.status === 'decided' && session.decidedRestaurantId
          ? await services.restaurants.getById(session.decidedRestaurantId)
          : null
      if (!active) return
      if (!session || !place) return setLoad({ status: 'missing' })
      const checkIn = await services.checkIns.getBySession(sessionId)
      if (!active) return
      setDishNotes(checkIn?.dishNotes ?? '')
      setAmount(checkIn?.amountSpent != null ? String(checkIn.amountSpent) : '')
      setTags(checkIn?.occasionTags ?? [])
      setLoad({ status: 'ready', session, place, checkIn })
    })()
    return () => {
      active = false
    }
  }, [services, scope.coupleId, sessionId])

  const homePath = scope.actor === 'owner' ? '/' : scope.listPath

  if (load.status === 'loading') {
    return (
      <p role="status" className="pt-8 text-muted">
        {t('common.loading')}
      </p>
    )
  }
  if (load.status === 'missing') {
    return (
      <div className="flex flex-col gap-4 pt-8">
        <h1 className="text-3xl">{t('checkin.notFound')}</h1>
        <Link to={homePath} className="inline-flex min-h-11 items-center font-medium text-clay underline">
          {t('decided.back')}
        </Link>
      </div>
    )
  }

  const ready = load
  const { session, place, checkIn } = ready
  const answered = checkIn !== null && checkIn.verdict !== null

  async function choose(verdict: Verdict | null) {
    setBusy(true)
    setError(null)
    try {
      const result = checkIn
        ? await changeCheckIn(services, checkIn, { verdict })
        : await recordCheckIn(services, {
            coupleId: scope.coupleId,
            sessionId: session.id,
            restaurantId: place.id,
            verdict,
            visitedOn: localDateString(new Date(session.decidedAt ?? Date.now())),
            by: scope.actor,
          })
      if (result.removedFromList) setRemovedFromList(true)
      if (verdict === null) {
        navigate(homePath)
        return
      }
      setLoad({ ...ready, checkIn: result.checkIn })
    } catch {
      setError(t('errors.unknown'))
    } finally {
      setBusy(false)
    }
  }

  async function saveDetails() {
    if (!checkIn) return
    const parsed = parseAmount(amount)
    if (parsed === 'invalid') {
      setAmountError(true)
      return
    }
    setAmountError(false)
    setBusy(true)
    setError(null)
    try {
      await changeCheckIn(services, checkIn, { dishNotes, amountSpent: parsed, occasionTags: tags })
      navigate(homePath)
    } catch {
      setError(t('errors.unknown'))
      setBusy(false)
    }
  }

  // ---- Step 1: the question
  if (!answered) {
    return (
      <div className="flex flex-col gap-6 pt-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl">{t('checkin.question', { name: place.name })}</h1>
        </div>
        {error ? <p role="alert" className="text-clay-dark">{error}</p> : null}
        <div className="flex flex-col gap-3" role="group" aria-label={t('checkin.question', { name: place.name })}>
          {VERDICTS.map((v) => (
            <Button
              key={v}
              variant={v === 'yes' ? 'primary' : 'secondary'}
              className="min-h-16 text-lg"
              disabled={busy}
              onClick={() => void choose(v)}
            >
              {t(`checkin.verdicts.${v}`)}
            </Button>
          ))}
        </div>
        {checkIn === null ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void choose(null)}
            className="min-h-11 self-center px-3 text-sm text-muted underline underline-offset-2"
          >
            {t('checkin.skip')}
          </button>
        ) : null}
      </div>
    )
  }

  // ---- Step 2: optional details (also the edit screen)
  const wouldReturn = checkIn.verdict === 'yes' || checkIn.verdict === 'occasion'
  return (
    <div className="flex flex-col gap-6 pt-4">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl">{t('checkin.saved')}</h1>
        <p className="text-muted">{place.name}</p>
        {removedFromList ? (
          <p className="text-sm text-olive" role="status">
            {t('checkin.movedOffList', { name: place.name })}
          </p>
        ) : null}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">{t('checkin.yourAnswer')}</legend>
        <div className="flex flex-wrap gap-2">
          {VERDICTS.map((v) => (
            <Chip key={v} selected={checkIn.verdict === v} disabled={busy} onClick={() => void choose(v)}>
              {t(`checkin.verdicts.${v}`)}
            </Chip>
          ))}
        </div>
      </fieldset>

      <section className="flex flex-col gap-5 rounded-3xl border border-line bg-white p-5">
        <h2 className="text-xl">{t('checkin.detailsTitle')}</h2>

        {wouldReturn ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">{t('checkin.occasions')}</legend>
            <div className="flex flex-wrap gap-2">
              {OCCASION_IDS.map((id) => (
                <Chip
                  key={id}
                  selected={tags.includes(id)}
                  onClick={() => setTags((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))}
                >
                  {t(`occasions.${id}`)}
                </Chip>
              ))}
            </div>
          </fieldset>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="dish-notes" className="text-sm font-medium">
            {t('checkin.dishNotes')}
          </label>
          <textarea
            id="dish-notes"
            rows={2}
            maxLength={280}
            value={dishNotes}
            onChange={(e) => setDishNotes(e.target.value)}
            placeholder={t('checkin.dishPlaceholder')}
            className="rounded-2xl border border-field bg-cream px-4 py-3 text-base placeholder:text-muted/70"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <TextField
            label={t('checkin.amount')}
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value)
              setAmountError(false)
            }}
            placeholder="4500"
            error={amountError ? t('checkin.amountInvalid') : undefined}
          />
          <p className="text-sm text-muted">{t('checkin.amountHint')}</p>
        </div>
      </section>

      {error ? <p role="alert" className="text-clay-dark">{error}</p> : null}
      <Button disabled={busy} onClick={() => void saveDetails()}>
        {t('checkin.done')}
      </Button>
    </div>
  )
}
