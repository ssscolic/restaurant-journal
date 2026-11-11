import { Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useListScope } from '@/features/list/scope'
import { useActiveSession } from './hooks'

/**
 * The partner's "Decide" tab. If a session is open they go straight to it;
 * otherwise they wait here, and it appears on its own when the owner starts one.
 */
export default function PartnerDecide() {
  const { t } = useTranslation()
  const scope = useListScope()
  const active = useActiveSession(scope.coupleId, scope.actor)

  if (active) return <Navigate to={`${scope.decidePath}/${active.id}`} replace />

  return (
    <div className="flex flex-col gap-3 pt-4">
      <h1 className="text-3xl">{t('decide.partnerEmpty.title')}</h1>
      <p role="status" className="text-muted">
        {active === undefined
          ? t('common.loading')
          : t('decide.partnerEmpty.body', { owner: scope.ownerName })}
      </p>
    </div>
  )
}
