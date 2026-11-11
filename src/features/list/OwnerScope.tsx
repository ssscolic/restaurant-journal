import { useMemo } from 'react'
import { Outlet } from 'react-router-dom'
import { useSession } from '@/hooks/session'
import { ListScopeProvider, type ListScope } from './scope'

/** Gives the shared screens (list, decide) an owner-scoped context. Mounted under the signed-in routes. */
export function OwnerScope() {
  const { couple } = useSession()
  const scope = useMemo<ListScope | null>(
    () =>
      couple && {
        coupleId: couple.id,
        actor: 'owner',
        ownerName: couple.ownerName,
        partnerName: couple.partner.displayName,
        listPath: '/list',
        addPath: '/list/add',
        decidePath: '/decide',
        checkInPath: '/checkin',
      },
    [couple],
  )
  if (!scope) return null
  return (
    <ListScopeProvider value={scope}>
      <Outlet />
    </ListScopeProvider>
  )
}
