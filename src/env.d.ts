/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Comma-separated emails allowed to open /admin/metrics. See .env.example. */
  readonly VITE_ADMIN_EMAILS?: string
  /** "local" (default, data stays in the browser) or "supabase". */
  readonly VITE_BACKEND?: string
  /** Public values: safe in the browser because data is protected by row-level security. */
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
