import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import type { Restaurant } from '@/domain/types'
import type { Participant, SessionView } from '@/lib/decision/types'
import { PlaceInfo } from '../PlaceInfo'
import { VetoButtons } from './VetoButtons'

interface Props {
  view: SessionView
  places: Map<string, Restaurant>
  names: Record<Participant, string>
  vetoers: Participant[]
  busy: boolean
  onConfirm: (id: string) => void
  onDraw: () => void
  onVeto: (id: string, who: Participant) => void
}

/** Both picked: show only the overlap, best first. */
export function RevealPhase({ view, places, names, vetoers, busy, onConfirm, onDraw, onVeto }: Props) {
  const { t } = useTranslation()
  const [chosen, setChosen] = useState<string | null>(null)
  const selectedId = chosen && view.overlap.includes(chosen) ? chosen : (view.overlap[0] ?? '')
  const selected = places.get(selectedId)
  const tie = view.tiedTop.length > 1

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl">
          {view.overlap.length === 1
            ? t('reveal.titleOne', { name: selected?.name ?? '…' })
            : t('reveal.titleMany', { count: view.overlap.length })}
        </h1>
        {view.overlap.length > 1 ? <p className="text-muted">{t('reveal.bestFirst')}</p> : null}
      </div>

      {tie ? (
        <section className="flex flex-col gap-3 rounded-2xl bg-sand p-4">
          <p>{t('reveal.tie')}</p>
          <Button variant="secondary" disabled={busy} onClick={onDraw}>
            {t('reveal.draw')}
          </Button>
        </section>
      ) : null}

      <ul className="flex flex-col gap-3">
        {view.overlap.map((id, index) => {
          const place = places.get(id)
          const isSelected = id === selectedId
          return (
            <li
              key={id}
              className={`flex flex-col gap-3 rounded-3xl border bg-white p-4 ${
                isSelected ? 'border-clay ring-2 ring-clay' : 'border-line'
              }`}
            >
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => setChosen(id)}
                className="flex min-h-12 items-center justify-between gap-3 text-left"
              >
                <PlaceInfo place={place} />
                {index === 0 && !tie ? (
                  <span className="shrink-0 rounded-full bg-clay px-2.5 py-1 text-xs font-medium text-white">
                    {t('reveal.best')}
                  </span>
                ) : null}
              </button>
              <VetoButtons
                vetoers={vetoers}
                available={view.vetoAvailable}
                names={names}
                placeName={place?.name ?? ''}
                disabled={busy}
                onVeto={(who) => onVeto(id, who)}
              />
            </li>
          )
        })}
      </ul>

      <p className="text-sm text-muted">{t('veto.hint')}</p>

      <Button disabled={!selected || busy} onClick={() => onConfirm(selectedId)}>
        {t('reveal.go', { name: selected?.name ?? '' })}
      </Button>
    </div>
  )
}
