/**
 * The translation key for a page's title, by URL. Screen readers announce the title when a
 * page loads, and a single-page app has to do that itself on every navigation.
 *
 * Returns null where the page sets its own title (the public guide uses the guide's name).
 */
const ROUTES: [RegExp, string][] = [
  [/^\/welcome$/, 'pageTitle.welcome'],
  [/^\/onboarding$/, 'pageTitle.onboarding'],
  [/^\/reset-password$/, 'pageTitle.resetPassword'],
  [/^\/$/, 'nav.home'],
  [/^\/list$/, 'nav.list'],
  [/^\/list\/add$/, 'pageTitle.add'],
  [/^\/decide$/, 'nav.decide'],
  [/^\/decide\/[^/]+$/, 'pageTitle.session'],
  [/^\/checkin\/[^/]+$/, 'pageTitle.checkIn'],
  [/^\/log$/, 'pageTitle.log'],
  [/^\/guide$/, 'nav.guide'],
  [/^\/settings$/, 'nav.settings'],
  [/^\/admin\/metrics$/, 'pageTitle.metrics'],
  // A partner's personal link never appears in the title: the path holds a secret.
  [/^\/p\/[^/]+$/, 'nav.list'],
  [/^\/p\/[^/]+\/add$/, 'pageTitle.add'],
  [/^\/p\/[^/]+\/decide$/, 'nav.decide'],
  [/^\/p\/[^/]+\/decide\/[^/]+$/, 'pageTitle.session'],
  [/^\/p\/[^/]+\/checkin\/[^/]+$/, 'pageTitle.checkIn'],
]

export function pageTitleKey(pathname: string): string | null {
  if (pathname.startsWith('/g/')) return null
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return ROUTES.find(([pattern]) => pattern.test(clean))?.[1] ?? null
}

/** "Page name · App name", or just the app name when the page has no title of its own. */
export function formatDocumentTitle(page: string | null, appName: string): string {
  return page ? `${page} · ${appName}` : appName
}
