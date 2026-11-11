import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Restaurant } from '@/domain/types'
import type { Participant, SessionView } from '@/lib/decision/types'
import { mapsUrl, placeMeta } from '../PlaceInfo'

export function DecidedPhase({
  view,
  place,
  names,
  homePath,
}: {
  view: SessionView
  place: Restaurant | undefined
  names: Record<Participant, string>
  homePath: string
}) {
  const { t } = useTranslation()
  const proposer = view.fallback?.proposer ?? 'owner'
  const chooser = view.fallback?.chooser ?? 'partner'

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-3xl">{t('decided.title')}</h1>
      <section className="flex flex-col gap-3 rounded-3xl bg-clay p-6 text-white">
        <h2 className="text-3xl">{place?.name ?? '…'}</h2>
        {place ? <p className="opacity-90">{placeMeta(place)}</p> : null}
        {place?.address ? <p className="opacity-90">{place.address}</p> : null}
        <p className="text-sm opacity-90">
          {view.decidedVia === 'fallback'
            ? t('decided.via.fallback', { chooser: names[chooser], proposer: names[proposer] })
            : t(`decided.via.${view.decidedVia ?? 'overlap'}`)}
        </p>
      </section>
      {place ? (
        <a
          href={mapsUrl(place)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-line bg-white px-5 font-medium hover:bg-sand"
        >
          {t('decided.openMaps')}
        </a>
      ) : null}
      <Link
        to={homePath}
        className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-sand px-5 font-medium hover:bg-line"
      >
        {t('decided.back')}
      </Link>
    </div>
  )
}

export function EndedPhase({
  view,
  isOwner,
  ownerName,
  newPath,
}: {
  view: SessionView
  isOwner: boolean
  ownerName: string
  newPath: string
}) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-3xl">{t('ended.title')}</h1>
      <p className="text-muted">{t(`ended.reason.${view.endedReason ?? 'cancelled'}`)}</p>
      {isOwner ? (
        <Link
          to={newPath}
          className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-clay px-5 font-medium text-white hover:bg-clay-dark"
        >
          {t('ended.startNew')}
        </Link>
      ) : (
        <p className="text-muted">{t('ended.askOwner', { owner: ownerName })}</p>
      )}
    </div>
  )
}
