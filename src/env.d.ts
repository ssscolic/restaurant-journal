/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Comma-separated emails allowed to open /admin/metrics. See .env.example. */
  readonly VITE_ADMIN_EMAILS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
