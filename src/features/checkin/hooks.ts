import { useCallback, useState } from 'react'
import type { CheckIn } from '@/domain/types'
import { useLiveRefresh } from '@/features/decide/hooks'
import { useServices } from '@/hooks/services'
import { findPendingCheckIn } from '@/lib/checkin/pending'
import type { DecisionSession } from '@/lib/decision/types'

/** The couple's log of meals, kept fresh. `null` while loading. */
export function useCheckIns(coupleId: string) {
  const { checkIns } = useServices()
  const [list, setList] = useState<CheckIn[] | null>(null)

  const refresh = useCallback(async () => {
    setList(await checkIns.listForCouple(coupleId))
  }, [checkIns, coupleId])

  useLiveRefresh(refresh, 5000)
  return { checkIns: list, refresh }
}

/**
 * The meal to ask "would you go back?" about right now, if any. `undefined`
 * while loading, `null` when nothing is due.
 */
export function usePendingCheckIn(coupleId: string) {
  const { sessions, checkIns } = useServices()
  const [pending, setPending] = useState<DecisionSession | null | undefined>(undefined)

  const refresh = useCallback(async () => {
    const [all, answered] = await Promise.all([
      sessions.listForCouple(coupleId),
      checkIns.listForCouple(coupleId),
    ])
    setPending(findPendingCheckIn(all, answered, new Date()))
  }, [sessions, checkIns, coupleId])

  useLiveRefresh(refresh, 30_000)
  return pending
}
