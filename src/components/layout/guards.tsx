import { Navigate, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getSavedPartnerToken } from '@/features/partner/partnerSession'
import { useSession } from '@/hooks/session'

function Splash() {
  const { t } = useTranslation()
  return (
    <div className="grid min-h-dvh place-items-center text-muted" role="status">
      {t('common.loading')}
    </div>
  )
}

/** Signed-in users with a couple only; everyone else is routed to the right step. */
export function RequireSetup() {
  const { status, user, couple } = useSession()
  if (status === 'loading') return <Splash />
  if (!user) return <Navigate to="/welcome" replace />
  if (!couple) return <Navigate to="/onboarding" replace />
  return <Outlet />
}

/** Signed-in, but still needs to create the couple. */
export function RequireUser({ children }: { children: React.ReactNode }) {
  const { status, user, couple } = useSession()
  if (status === 'loading') return <Splash />
  if (!user) return <Navigate to="/welcome" replace />
  if (couple) return <Navigate to="/" replace />
  return children
}

/**
 * Public entry: signed-in users skip ahead, and a partner returning on a
 * device that already opened their link goes straight back to it.
 */
export function PublicOnly({ children }: { children: React.ReactNode }) {
  const { status, user } = useSession()
  if (status === 'loading') return <Splash />
  if (user) return <Navigate to="/" replace />
  const partnerToken = getSavedPartnerToken()
  if (partnerToken) return <Navigate to={`/p/${partnerToken}`} replace />
  return children
}
