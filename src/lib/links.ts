export type LinkKind = 'instagram' | 'google-maps' | 'other'

export interface ParsedLink {
  kind: LinkKind
  /** Normalized, always http(s), safe to use as an href. */
  url: string
  /** Instagram account name without the @, when the link points to a profile. */
  handle?: string
  /** Place name pulled from a Google Maps URL, when present. */
  suggestedName?: string
}

const NON_PROFILE_PATHS = new Set(['p', 'reel', 'reels', 'tv', 'stories', 'explore', 'accounts'])

function toUrl(input: string): URL | null {
  const text = input.trim()
  if (!text || /\s/.test(text)) return null
  // "instagram.com/foo" typed or pasted without a scheme
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text)
    ? text
    : /^[\w-]+(\.[\w-]+)+(\/|$|\?|#)/.test(text)
      ? `https://${text}`
      : null
  if (!withScheme) return null
  try {
    const url = new URL(withScheme)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null
  } catch {
    return null
  }
}

function mapsNameFromPath(pathname: string): string | undefined {
  const match = /\/maps\/place\/([^/]+)/.exec(pathname)
  if (!match?.[1]) return undefined
  try {
    const name = decodeURIComponent(match[1].replaceAll('+', ' ')).trim()
    return name && !/^-?\d+\.\d+,/.test(name) ? name : undefined
  } catch {
    return undefined
  }
}

/** A Google Maps search for a place by name and address, used when we have no saved Maps link. */
export function mapsSearchUrl(name: string, address: string): string {
  const query = [name, address, 'Beograd'].filter(Boolean).join(', ')
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

/**
 * Recognizes Instagram and Google Maps links pasted by users. We never fetch
 * the link: we only read what is in the URL and keep it as the "source".
 * Returns null for anything that isn't an http(s) link (e.g. `javascript:`).
 */
export function parseSourceLink(input: string): ParsedLink | null {
  const url = toUrl(input)
  if (!url) return null
  const host = url.hostname.toLowerCase().replace(/^www\./, '')

  if (host === 'instagram.com' || host.endsWith('.instagram.com') || host === 'instagr.am') {
    const first = url.pathname.split('/').filter(Boolean)[0]
    const handle = first && !NON_PROFILE_PATHS.has(first.toLowerCase()) ? first : undefined
    return { kind: 'instagram', url: url.toString(), handle }
  }

  const isGoogleMaps =
    host === 'maps.app.goo.gl' ||
    host === 'maps.google.com' ||
    (host === 'goo.gl' && url.pathname.startsWith('/maps')) ||
    (/^google\.[a-z.]+$/.test(host) && url.pathname.startsWith('/maps'))
  if (isGoogleMaps) {
    const q = url.searchParams.get('q')
    const suggestedName =
      mapsNameFromPath(url.pathname) ?? (q && !/^-?\d/.test(q) ? q.trim() : undefined)
    return { kind: 'google-maps', url: url.toString(), suggestedName }
  }

  return { kind: 'other', url: url.toString() }
}
