import { useTranslation } from 'react-i18next'
import type { PublicGuide, PublicGuidePlace } from '@/domain/types'
import { priceLabel } from '@/lib/utils'

function PlaceCard({ place }: { place: PublicGuidePlace }) {
  const { t } = useTranslation()
  const meta = [place.neighborhood, place.cuisine, priceLabel(place.priceLevel)].filter(Boolean).join(' · ')
  const linkClass =
    'inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-clay underline underline-offset-2 hover:bg-sand hover:text-clay-dark'

  return (
    <li className="flex flex-col gap-3 rounded-3xl border border-line bg-white p-5">
      <div>
        <h3 className="text-xl leading-snug">{place.name}</h3>
        {meta ? <p className="text-sm text-muted">{meta}</p> : null}
      </div>
      {place.dishNotes ? (
        <p className="rounded-2xl bg-sand px-4 py-3">
          <span className="block text-xs font-medium uppercase tracking-wide text-muted">{t('guide.tip')}</span>
          {place.dishNotes}
        </p>
      ) : null}
      <div className="-mx-3 flex flex-wrap">
        <a href={place.mapsUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
          {t('guide.maps')}
        </a>
        {place.instagramUrl ? (
          <a href={place.instagramUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
            {t('guide.instagram')}
          </a>
        ) : null}
      </div>
    </li>
  )
}

/**
 * The guide as visitors see it. Used by the public page and by the owner's
 * preview, so what you preview is exactly what gets shared.
 */
export function GuideView({ guide, titleAs: Title = 'h1' }: { guide: PublicGuide; titleAs?: 'h1' | 'h2' | 'h3' }) {
  const { t } = useTranslation()

  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-col gap-3 rounded-3xl bg-clay p-7 text-white">
        <Title className="text-4xl leading-tight">{guide.title ?? t('guide.defaultTitle')}</Title>
        <p className="w-fit rounded-full bg-white/20 px-3 py-1 text-sm font-medium">
          {t('guide.summary', { count: guide.placeCount })}
        </p>
      </header>

      {guide.groups.map((group) => {
        const headingId = `group-${group.id}`
        return (
          <section key={group.id} aria-labelledby={headingId} className="flex flex-col gap-4">
            <h2 id={headingId} className="text-2xl">
              {group.id === 'more' ? t('guide.more') : t(`occasions.${group.id}`)}
            </h2>
            <ul className="flex flex-col gap-4">
              {group.places.map((place) => (
                <PlaceCard key={place.slug} place={place} />
              ))}
            </ul>
          </section>
        )
      })}
    </article>
  )
}
