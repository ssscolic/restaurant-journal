import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Couple, NewCouple, User } from '@/domain/types'
import { useServices } from './services'

type Status = 'loading' | 'ready'

interface SessionValue {
  status: Status
  user: User | null
  couple: Couple | null
  createCouple: (input: Omit<NewCouple, 'ownerId'>) => Promise<void>
  reload: () => Promise<void>
}

const SessionContext = createContext<SessionValue | null>(null)

/** Holds who is signed in and which couple they belong to. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const { auth, couples } = useServices()
  const [status, setStatus] = useState<Status>('loading')
  const [user, setUser] = useState<User | null>(null)
  const [couple, setCouple] = useState<Couple | null>(null)

  const load = useCallback(
    async (next: User | null) => {
      setUser(next)
      setCouple(next ? await couples.getForOwner(next.id) : null)
      setStatus('ready')
    },
    [couples],
  )

  useEffect(() => {
    let active = true
    void auth.getUser().then((u) => {
      if (active) void load(u)
    })
    const unsubscribe = auth.onChange((u) => void load(u))
    return () => {
      active = false
      unsubscribe()
    }
  }, [auth, load])

  const createCouple = useCallback(
    async (input: Omit<NewCouple, 'ownerId'>) => {
      if (!user) throw new Error('Not signed in')
      setCouple(await couples.create({ ...input, ownerId: user.id }))
    },
    [couples, user],
  )

  const reload = useCallback(async () => load(await auth.getUser()), [auth, load])

  const value = useMemo(
    () => ({ status, user, couple, createCouple, reload }),
    [status, user, couple, createCouple, reload],
  )
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>')
  return ctx
}
