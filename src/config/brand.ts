/**
 * Single source of truth for the product name and look.
 * TableMatch is a placeholder: change `name` here (and the strings in
 * src/i18n/locales if you want different wording) to rename the app.
 * This file is also read by vite.config.ts for the PWA manifest and index.html,
 * so keep it free of browser-only code and path aliases.
 */
export const brand = {
  name: 'TableMatch',
  shortName: 'TableMatch',
  description: 'Decide where to eat together, remember where you have been.',
  launchCity: 'Belgrade',
  themeColor: '#B84A33',
  backgroundColor: '#FBF5EC',
  /** Prefix for everything this app stores in the browser. */
  storageKey: 'tablematch',
  auth: {
    email: true,
    google: true,
    /** Needs an Apple Developer account and is not required for a PWA. */
    apple: false,
  },
} as const
