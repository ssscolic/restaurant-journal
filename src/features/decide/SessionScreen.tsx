import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useListScope } from '@/features/list/scope'
import { useServices } from '@/hooks/services'
import { DecisionError, otherParticipant } from '@/lib/decision/engine'
import type { Participant, SessionView } from '@/lib/decision/types'
import { usePlaces, useSessionView } from './hooks'
import { FallbackPhase } from './phases/FallbackPhase'
import { PickPhase } from './phases/PickPhase'
import { RevealPhase } from './phases/RevealPhase'
import { DecidedPhase, EndedPhase } from './phases/ResultPhases'
import { WaitingPhase } from './phases/WaitingPhase'

/**
 * One decision session, for whoever is holding the phone. Normally that is
 * the person the screen is scoped to. The owner can also hand the phone to the
 * partner ("pass the phone"): then `acting` switches and the other person's
 * picks stay hidden because the screen only ever receives that person's view.
 */
export default function SessionScreen() {
  const { t } = useTranslation()
  const { sessionId = '' } = useParams()
  const { sessions, wishlist } = useServices()
  const scope = useListScope()

  const [acting, setActing] = useState<Participant>(scope.actor)
  const [deviceShared, setDeviceShared] = useState(false)
  const [handoverTo, setHandoverTo] = useState<Participant | null>(null)
  const [busy, setBusy] = useState(false)
  const [errorCode, setErrorCode] = useState<string | null>(null)
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set())

  const { view, setView, refresh } = useSessionView(sessionId, acting)
  const places = usePlaces(view?.candidateIds ?? [])

  const names: Record<Participant, string> = useMemo(
    () => ({ owner: scope.ownerName, partner: scope.partnerName }),
    [scope.ownerName, scope.partnerName],
  )

  useEffect(() => {
    void wishlist.list(scope.coupleId).then((items) => setWishlistIds(new Set(items.map((i) => i.restaurantId))))
  }, [wishlist, scope.coupleId])

  // The partner opening the session from their own link counts as joining.
  const joinedRef = useRef(false)
  useEffect(() => {
    if (scope.actor !== 'partner' || joinedRef.current || !sessionId) return
    joinedRef.current = true
    void sessions.markPartnerJoined(sessionId, 'link')
  }, [scope.actor, sessions, sessionId])

  async function act(run: () => Promise<SessionView>) {
    setBusy(true)
    setErrorCode(null)
    try {
      setView(await run())
    } catch (e) {
      setErrorCode(e instanceof DecisionError ? e.code : 'unknown')
      await refresh()
    } finally {
      setBusy(false)
    }
  }

  function confirmHandover() {
    if (!handoverTo) return
    if (handoverTo === 'partner') void sessions.markPartnerJoined(sessionId, 'device')
    setDeviceShared(true)
    setActing(handoverTo)
    setHandoverTo(null)
    setErrorCode(null)
  }

  const homePath = scope.actor === 'owner' ? '/' : scope.listPath
  const other = otherParticipant(acting)

  // --- Pass-the-phone screen: hides everything until the right person is holding it.
  if (handoverTo) {
    return (
      <div className="flex flex-col gap-5 pt-8">
        <h1 className="text-3xl">{t('handover.title', { name: names[handoverTo] })}</h1>
        <p className="text-muted">{t('handover.body')}</p>
        <Button onClick={confirmHandover}>{t('handover.confirm', { name: names[handoverTo] })}</Button>
      </div>
    )
  }

  if (view === undefined) {
    return (
      <p role="status" className="pt-8 text-muted">
        {t('common.loading')}
      </p>
    )
  }

  if (view === null) {
    return (
      <div className="flex flex-col gap-4 pt-8">
        <h1 className="text-3xl">{t('session.notFound')}</h1>
        <Link to={scope.decidePath} className="inline-flex min-h-11 items-center font-medium text-clay underline">
          {t('session.toDecide')}
        </Link>
      </div>
    )
  }

  const open = view.status === 'picking' || view.status === 'revealed' || view.status === 'fallback'
  const chooser = view.fallback?.chooser
  const canChoose = chooser !== undefined && (deviceShared || acting === chooser)
  // Everyone on this device may veto in the reveal; only the chooser in the fallback.
  const vetoers: Participant[] = deviceShared ? ['owner', 'partner'] : [acting]

  let body: React.ReactNode
  switch (view.status) {
    case 'picking':
      body =
        view.myPicks === null ? (
          <PickPhase
            key={acting}
            candidateIds={view.candidateIds}
            places={places}
            wishlistIds={wishlistIds}
            otherName={names[other]}
            busy={busy}
            onLockIn={(ids) => void act(() => sessions.submitPicks(sessionId, acting, ids))}
          />
        ) : (
          <WaitingPhase
            coupleId={scope.coupleId}
            sessionId={sessionId}
            acting={acting}
            otherName={names[other]}
            deviceShared={deviceShared}
            onHandOver={() => setHandoverTo(other)}
          />
        )
      break
    case 'revealed':
      body = (
        <RevealPhase
          view={view}
          places={places}
          names={names}
          vetoers={vetoers}
          busy={busy}
          onConfirm={(id) => void act(() => sessions.confirm(sessionId, acting, id))}
          onDraw={() => void act(() => sessions.draw(sessionId, acting))}
          onVeto={(id, who) => void act(() => sessions.veto(sessionId, who, id))}
        />
      )
      break
    case 'fallback':
      body = view.fallback ? (
        <FallbackPhase
          view={{ ...view, fallback: view.fallback }}
          places={places}
          names={names}
          canChoose={canChoose}
          busy={busy}
          onChoose={(id) => void act(() => sessions.chooseFallback(sessionId, view.fallback!.chooser, id))}
          onVeto={(id) => void act(() => sessions.veto(sessionId, view.fallback!.chooser, id))}
        />
      ) : null
      break
    case 'decided':
      body = (
        <DecidedPhase
          view={view}
          place={view.decidedRestaurantId ? places.get(view.decidedRestaurantId) : undefined}
          names={names}
          homePath={homePath}
        />
      )
      break
    case 'ended':
      body = (
        <EndedPhase
          view={view}
          isOwner={scope.actor === 'owner'}
          ownerName={scope.ownerName}
          newPath={scope.decidePath}
        />
      )
      break
  }

  return (
    <div className="flex flex-col gap-4 pt-4">
      {errorCode ? (
        <p role="alert" className="rounded-2xl bg-sand px-4 py-3 text-clay-dark">
          {t(`errors.${errorCode}`, { defaultValue: t('errors.unknown') })}
        </p>
      ) : null}

      {body}

      {open && (scope.actor === 'owner' || deviceShared) ? (
        <button
          type="button"
          className="mt-2 min-h-11 self-center px-3 text-sm text-muted underline underline-offset-2"
          onClick={() => {
            if (window.confirm(t('session.cancelConfirm'))) {
              void act(() => sessions.cancel(sessionId, scope.actor))
            }
          }}
        >
          {t('session.cancel')}
        </button>
      ) : null}
    </div>
  )
}
