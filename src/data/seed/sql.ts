import type { Restaurant } from '@/domain/types'

/** A SQL string literal: single quotes doubled, so no value can break out of it. */
const text = (value: string): string => `'${value.replaceAll("'", "''")}'`

const textArray = (values: string[]): string =>
  values.length ? `array[${values.map(text).join(', ')}]::text[]` : `'{}'::text[]`

const nullable = (value: string | number | null, format: (v: never) => string): string =>
  value === null ? 'null' : format(value as never)

const number = (value: number): string => {
  if (!Number.isFinite(value)) throw new Error(`Not a finite number: ${value}`)
  return String(value)
}

/**
 * The curated restaurant list as an idempotent SQL upsert (supabase/seed.sql).
 * Re-running it updates the curated rows and never touches places couples added.
 */
export function seedToSql(restaurants: Restaurant[]): string {
  const rows = [...restaurants]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(
      (r) =>
        `  (${[
          text(r.id),
          text(r.slug),
          `'seed'`,
          'null',
          text(r.name),
          text(r.neighborhood),
          text(r.cuisine),
          nullable(r.priceLevel, number),
          textArray(r.tags),
          text(r.address),
          nullable(r.lat, number),
          nullable(r.lng, number),
          nullable(r.mapsUrl, text),
          nullable(r.instagramUrl, text),
        ].join(', ')})`,
    )

  return `-- Curated restaurants. GENERATED from src/data/seed/restaurants.seed.json: do not edit by hand.
-- Regenerate with:  UPDATE_SEED_SQL=1 npm test -- seed-sql
-- Safe to run more than once. Places couples added themselves are never touched.

insert into public.restaurants
  (id, slug, source, created_by_couple, name, neighborhood, cuisine, price_level, tags, address, lat, lng, maps_url, instagram_url)
values
${rows.join(',\n')}
on conflict (id) do update set
  slug          = excluded.slug,
  name          = excluded.name,
  neighborhood  = excluded.neighborhood,
  cuisine       = excluded.cuisine,
  price_level   = excluded.price_level,
  tags          = excluded.tags,
  address       = excluded.address,
  lat           = excluded.lat,
  lng           = excluded.lng,
  maps_url      = excluded.maps_url,
  instagram_url = excluded.instagram_url
where public.restaurants.source = 'seed';
`
}
