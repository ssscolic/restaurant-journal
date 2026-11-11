import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { nameOf, useListScope } from '@/features/list/scope'
import { otherParticipant } from '@/lib/decision/engine'
import { useActiveSession } from './hooks'

/** "A session is in progress" with a way back into it. Renders nothing when there isn't one. */
export function ActiveSessionCard() {
  const { t } = useTranslation()
  const scope = useListScope()
  const view = useActiveSession(scope.coupleId, scope.actor)
  if (!view) return null

  const other = nameOf(scope, otherParticipant(scope.actor))
  const status =
    view.status === 'picking'
      ? view.myPicks === null
        ? t('decide.active.yourTurn')
        : t('decide.active.waiting', { name: other })
      : view.status === 'revealed'
        ? t('decide.active.reveal')
        : t('decide.active.fallback')

  return (
    <Link
      to={`${scope.decidePath}/${view.id}`}
      className="flex flex-col gap-1 rounded-3xl bg-clay p-6 text-white hover:bg-clay-dark"
    >
      <span className="text-sm font-medium opacity-90">{t('decide.active.title')}</span>
      <span className="font-display text-2xl">{status}</span>
      <span className="mt-2 text-sm font-medium underline underline-offset-2">
        {t('decide.active.continue')}
      </span>
    </Link>
  )
}
