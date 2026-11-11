import { createContext, useContext } from 'react'
import type { Actor } from '@/domain/types'

/**
 * Who is looking at the list and where its screens live. The same list and
 * add-place screens serve the signed-in owner (`/list`) and the partner on
 * their personal link (`/p/:token`).
 */
export interface ListScope {
  coupleId: string
  actor: Actor
  ownerName: string
  partnerName: string
  listPath: string
  addPath: string
  /** Where decision sessions live: `/decide` for the owner, `/p/<token>/decide` for the partner. */
  decidePath: string
  /** Where a meal's check-in lives: `/checkin` for the owner, `/p/<token>/checkin` for the partner. */
  checkInPath: string
}

const ListScopeContext = createContext<ListScope | null>(null)

export const ListScopeProvider = ListScopeContext.Provider

export function useListScope(): ListScope {
  const ctx = useContext(ListScopeContext)
  if (!ctx) throw new Error('useListScope must be used inside <ListScopeProvider>')
  return ctx
}

export function nameOf(scope: ListScope, actor: Actor): string {
  return actor === 'owner' ? scope.ownerName : scope.partnerName
}
