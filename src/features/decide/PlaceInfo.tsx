import type { Restaurant } from '@/domain/types'
import { priceLabel } from '@/lib/utils'

export const placeMeta = (r: Restaurant): string =>
  [r.neighborhood, r.cuisine, priceLabel(r.priceLevel)].filter(Boolean).join(' · ')

/** A link that opens the place in Google Maps: the saved link if there is one, otherwise a search. */
export function mapsUrl(r: Restaurant): string {
  if (r.mapsUrl) return r.mapsUrl
  const query = [r.name, r.address, 'Beograd'].filter(Boolean).join(', ')
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

export function PlaceInfo({ place }: { place: Restaurant | undefined }) {
  if (!place) return <span className="text-muted">…</span>
  return (
    <span className="min-w-0">
      <span className="block truncate font-medium">{place.name}</span>
      <span className="block truncate text-sm text-muted">{placeMeta(place)}</span>
    </span>
  )
}
