import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { Services } from '@/data/ports'
import { backend } from '@/data/backend'
import { createLocalServices } from '@/data/local'

const ServicesContext = createContext<Services | null>(null)

/**
 * Provides the data layer to the app. This is the one place that decides
 * between the local implementation and (later) Supabase.
 */
export function ServicesProvider({
  children,
  services,
}: {
  children: ReactNode
  services?: Services
}) {
  const value = useMemo(() => {
    if (services) return services
    if (backend === 'supabase') {
      throw new Error('VITE_BACKEND=supabase is not implemented yet (it arrives in Phase B2). Use local.')
    }
    return createLocalServices()
  }, [services])
  return <ServicesContext.Provider value={value}>{children}</ServicesContext.Provider>
}

export function useServices(): Services {
  const ctx = useContext(ServicesContext)
  if (!ctx) throw new Error('useServices must be used inside <ServicesProvider>')
  return ctx
}
