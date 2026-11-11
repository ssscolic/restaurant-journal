import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import type { Restaurant } from '@/domain/types'
import type { Participant, SessionView } from '@/lib/decision/types'
import { PlaceInfo } from '../PlaceInfo'
import { VetoButtons } from './VetoButtons'

interface Props {
  view: SessionView & { fallback: NonNullable<SessionView['fallback']> }
  places: Map<string, Restaurant>
  names: Record<Participant, string>
  /** Whether this device may act as the chooser (their own phone, or a shared one). */
  canChoose: boolean
  busy: boolean
  onChoose: (id: string) => void
  onVeto: (id: string) => void
}

/** No overlap: the proposer's picks are offered and the chooser takes one. */
export function FallbackPhase({ view, places, names, canChoose, busy, onChoose, onVeto }: Props) {
  const { t } = useTranslation()
  const { proposer, chooser, proposals } = view.fallback

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl">{t('fallback.title')}</h1>
        <p className="text-muted">
          {canChoose
            ? t('fallback.chooserBody', { proposer: names[proposer] })
            : t('fallback.proposerBody', { chooser: names[chooser] })}
        </p>
      </div>

      <ul className="flex flex-col gap-3">
        {proposals.map((id) => {
          const place = places.get(id)
          return (
            <li key={id} className="flex flex-col gap-3 rounded-3xl border border-line bg-white p-4">
              <PlaceInfo place={place} />
              {canChoose ? (
                <div className="flex flex-col gap-2">
                  <Button disabled={busy} onClick={() => onChoose(id)}>
                    {t('fallback.choose', { name: place?.name ?? '' })}
                  </Button>
                  <VetoButtons
                    vetoers={[chooser]}
                    available={view.vetoAvailable}
                    names={names}
                    placeName={place?.name ?? ''}
                    disabled={busy}
                    onVeto={() => onVeto(id)}
                  />
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>

      {canChoose ? <p className="text-sm text-muted">{t('veto.hint')}</p> : null}
    </div>
  )
}
