import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { brand } from '@/config/brand'
import { formatDocumentTitle, pageTitleKey } from '@/lib/pageTitle'

/**
 * Makes navigation perceivable without sight. A single-page app never reloads, so on each
 * route change this sets the document title and moves keyboard focus to the new page's
 * content; screen readers then announce the new page, and keyboard users start at its top
 * rather than on a link that no longer exists. Renders nothing.
 */
export function RouteAnnouncer() {
  const { t, i18n } = useTranslation()
  const { pathname } = useLocation()
  const firstRender = useRef(true)

  // Also re-runs when the language changes, so the title follows it.
  useEffect(() => {
    const key = pageTitleKey(pathname)
    // The public guide sets its own title.
    if (key === null && pathname.startsWith('/g/')) return
    document.title = formatDocumentTitle(key ? t(key) : null, brand.name)
  }, [pathname, t, i18n.language])

  useEffect(() => {
    // The first page load is announced by the browser itself.
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    const target = document.getElementById('main') ?? document.querySelector<HTMLElement>('h1')
    if (!target) return
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
    target.style.outline = 'none'
    target.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [pathname])

  return null
}
