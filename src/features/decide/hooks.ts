import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Restaurant } from '@/domain/types'
import type { Participant, SessionView } from '@/lib/decision/types'
import { useServices } from '@/hooks/services'

const POLL_MS = 2000

/** Calls `refresh` now, every few seconds while the tab is visible, and when another tab changes storage. */
export function useLiveRefresh(refresh: () => Promise<void>, intervalMs: number) {
  useEffect(() => {
    void refresh()
    const onChange = () => void refresh()
    window.addEventListener('storage', onChange)
    document.addEventListener('visibilitychange', onChange)
    const timer = setInterval(() => {
      if (!document.hidden) void refresh()
    }, intervalMs)
    return () => {
      window.removeEventListener('storage', onChange)
      document.removeEventListener('visibilitychange', onChange)
      clearInterval(timer)
    }
  }, [refresh, intervalMs])
}

/**
 * One session as `viewer` may see it, kept fresh by polling. `view` is
 * undefined while loading and null if the session does not exist.
 */
export function useSessionView(sessionId: string, viewer: Participant) {
  const { sessions } = useServices()
  const [state, setState] = useState<SessionView | null | undefined>(undefined)

  const refresh = useCallback(async () => {
    setState(await sessions.getView(sessionId, viewer))
  }, [sessions, sessionId, viewer])

  useLiveRefresh(refresh, POLL_MS)

  // Ignore a view fetched for the other person (e.g. right after handing over the phone).
  const view = state && state.viewer !== viewer ? undefined : state
  return { view, setView: setState, refresh }
}

/** The couple's open session, if any (polled, so a new session appears on the partner's screen). */
export function useActiveSession(coupleId: string, viewer: Participant) {
  const { sessions } = useServices()
  const [view, setView] = useState<SessionView | null | undefined>(undefined)

  const refresh = useCallback(async () => {
    setView(await sessions.getActive(coupleId, viewer))
  }, [sessions, coupleId, viewer])

  useLiveRefresh(refresh, 3000)
  return view
}

/** Restaurants by id, for rendering a session's candidates. */
export function usePlaces(ids: string[]): Map<string, Restaurant> {
  const { restaurants } = useServices()
  const [places, setPlaces] = useState<Map<string, Restaurant>>(new Map())
  const key = ids.join('|')
  const stableIds = useMemo(() => (key ? key.split('|') : []), [key])

  useEffect(() => {
    let active = true
    void Promise.all(stableIds.map((id) => restaurants.getById(id))).then((found) => {
      if (!active) return
      setPlaces(new Map(found.flatMap((r) => (r ? [[r.id, r] as const] : []))))
    })
    return () => {
      active = false
    }
  }, [restaurants, stableIds])

  return places
}
