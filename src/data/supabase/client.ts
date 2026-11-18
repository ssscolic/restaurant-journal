import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

export type Client = SupabaseClient<Database>

/** The public connection details, from the environment. */
export function supabaseConfig(): { url: string; key: string } {
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) {
    throw new Error(
      'VITE_BACKEND=supabase needs VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (see .env.example).',
    )
  }
  return { url, key }
}

let shared: Client | null = null

/**
 * The browser's connection to Supabase: one shared instance (two would fight over the saved
 * session). It uses the public (publishable/anon) key: the key is meant to be visible, because what
 * each person can read or change is decided by the row-level security rules in the database.
 */
export function getSupabaseBrowserClient(): Client {
  if (!shared) {
    const { url, key } = supabaseConfig()
    shared = createClient<Database>(url, key, {
      auth: {
        // Links in emails (confirmation, password reset) carry a one-time code that is exchanged for a session.
        flowType: 'pkce',
        detectSessionInUrl: true,
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  }
  return shared
}
