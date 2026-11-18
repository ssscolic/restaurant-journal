export type Backend = 'local' | 'supabase'

/**
 * Which data layer the app uses. `local` keeps everything in the browser (demos,
 * fast tests); `supabase` talks to the real backend. A typo is an error, never a
 * silent fall back to local mode, which would look like it worked while saving nothing.
 */
export function parseBackend(raw: string | undefined): Backend {
  if (raw === undefined || raw === '' || raw === 'local') return 'local'
  if (raw === 'supabase') return 'supabase'
  throw new Error(`VITE_BACKEND must be "local" or "supabase", got "${raw}"`)
}

export const backend: Backend = parseBackend(import.meta.env.VITE_BACKEND)
