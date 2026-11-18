import { z } from 'zod'
import { OCCASION_IDS } from '@/config/occasions'
import type {
  CheckIn,
  Guide,
  GuideGroupId,
  GuidePatch,
  PublicGuide,
  PublicGuidePlace,
  Restaurant,
} from '@/domain/types'
import { mapsSearchUrl, parseSourceLink } from '@/lib/links'

const wouldGoBack = (c: CheckIn) => c.verdict === 'yes' || c.verdict === 'occasion'

/** Newest meal first. */
const newestFirst = (a: CheckIn, b: CheckIn) =>
  b.visitedOn.localeCompare(a.visitedOn) || b.createdAt.localeCompare(a.createdAt)

/** Only http(s) links ever reach the public page. */
function safeUrl(url: string | null, kind: 'instagram' | 'google-maps'): string | null {
  if (!url) return null
  const parsed = parseSourceLink(url)
  return parsed && parsed.kind === kind ? parsed.url : null
}

/**
 * Builds the public, read-only guide from the couple's check-ins. This is the
 * privacy boundary: it returns only a place's public details and (optionally)
 * the couple's dish tip. Amounts, dates, ids, names and the couple's other
 * data never appear in the result.
 *
 * A place is included if the couple's most recent answer for it is "yes" or
 * "for the right occasion". It appears under each occasion tag it has been
 * given; places without a tag go under "more".
 */
export function buildPublicGuide(input: {
  guide: Pick<Guide, 'title' | 'showDishNotes'>
  checkIns: CheckIn[]
  restaurants: ReadonlyMap<string, Restaurant>
}): PublicGuide {
  const { guide, checkIns, restaurants } = input

  const byPlace = new Map<string, CheckIn[]>()
  for (const c of [...checkIns].filter((c) => c.verdict !== null).sort(newestFirst)) {
    byPlace.set(c.restaurantId, [...(byPlace.get(c.restaurantId) ?? []), c])
  }

  const entries: { place: PublicGuidePlace; tags: string[] }[] = []
  for (const [restaurantId, visits] of byPlace) {
    const restaurant = restaurants.get(restaurantId)
    const latest = visits[0]
    if (!restaurant || !latest || !wouldGoBack(latest)) continue

    const good = visits.filter(wouldGoBack)
    const tags = [...new Set(good.flatMap((c) => c.occasionTags))]
    const note = good.map((c) => c.dishNotes.trim()).find((n) => n !== '')

    entries.push({
      tags,
      place: {
        slug: restaurant.slug,
        name: restaurant.name,
        neighborhood: restaurant.neighborhood,
        cuisine: restaurant.cuisine,
        priceLevel: restaurant.priceLevel,
        dishNotes: guide.showDishNotes && note ? note : null,
        mapsUrl: safeUrl(restaurant.mapsUrl, 'google-maps') ?? mapsSearchUrl(restaurant.name, restaurant.address),
        instagramUrl: safeUrl(restaurant.instagramUrl, 'instagram'),
      },
    })
  }

  const byName = (a: PublicGuidePlace, b: PublicGuidePlace) => a.name.localeCompare(b.name)
  const groupIds: GuideGroupId[] = [...OCCASION_IDS, 'more']
  const groups = groupIds
    .map((id) => ({
      id,
      places: entries
        .filter((e) => (id === 'more' ? !e.tags.some(isKnownOccasion) : e.tags.includes(id)))
        .map((e) => e.place)
        .sort(byName),
    }))
    .filter((g) => g.places.length > 0)

  return {
    title: guide.title,
    groups,
    placeCount: entries.length,
    showsDishNotes: guide.showDishNotes,
  }
}

function isKnownOccasion(tag: string): boolean {
  return (OCCASION_IDS as readonly string[]).includes(tag)
}

const guidePatchSchema = z.object({
  title: z.string().trim().max(60).nullable().optional(),
  isPublic: z.boolean().optional(),
  showDishNotes: z.boolean().optional(),
})

/**
 * Validates a change to the guide settings and applies it to the current ones.
 * An empty or null title means "use the default title". Throws a ZodError for a bad value.
 */
export function applyGuidePatch(
  current: Pick<Guide, 'title' | 'isPublic' | 'showDishNotes'>,
  patch: GuidePatch,
): Pick<Guide, 'title' | 'isPublic' | 'showDishNotes'> {
  const parsed = guidePatchSchema.parse(patch)
  return {
    title: parsed.title === undefined ? current.title : parsed.title ? parsed.title : null,
    isPublic: parsed.isPublic ?? current.isPublic,
    showDishNotes: parsed.showDishNotes ?? current.showDishNotes,
  }
}
