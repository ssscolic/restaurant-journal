import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { decision } from '@/config/decision'
import { Button } from '@/components/ui/Button'
import type { Restaurant } from '@/domain/types'
import { PlaceInfo } from '../PlaceInfo'

interface Props {
  candidateIds: string[]
  places: Map<string, Restaurant>
  wishlistIds: Set<string>
  otherName: string
  busy: boolean
  onLockIn: (ids: string[]) => void
}

/** Secretly choose up to 3, in order. Tap order is rank: the first tap counts most. */
export function PickPhase({ candidateIds, places, wishlistIds, otherName, busy, onLockIn }: Props) {
  const { t } = useTranslation()
  const [picked, setPicked] = useState<string[]>([])
  const full = picked.length >= decision.maxPicks

  function toggle(id: string) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < decision.maxPicks ? [...p, id] : p))
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl">{t('pick.title', { max: decision.maxPicks })}</h1>
        <p className="text-muted">{t('pick.body', { name: otherName })}</p>
        <p className="text-sm text-muted">{t('pick.rankHint')}</p>
      </div>

      <ul className="flex flex-col gap-2">
        {candidateIds.map((id) => {
          const place = places.get(id)
          const order = picked.indexOf(id) + 1
          const selected = order > 0
          const blocked = full && !selected
          return (
            <li key={id}>
              <button
                type="button"
                aria-pressed={selected}
                disabled={!place || blocked}
                onClick={() => toggle(id)}
                className={`flex min-h-16 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-colors ${
                  selected
                    ? 'border-clay bg-white ring-2 ring-clay'
                    : 'border-line bg-white hover:bg-sand disabled:opacity-50'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`grid size-9 shrink-0 place-items-center rounded-full border text-base font-semibold ${
                    selected ? 'border-clay bg-clay text-white' : 'border-line text-transparent'
                  }`}
                >
                  {selected ? order : '·'}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <PlaceInfo place={place} />
                  {wishlistIds.has(id) ? (
                    <span className="w-fit rounded-full bg-sand px-2.5 py-0.5 text-xs font-medium text-olive">
                      {t('pick.onList')}
                    </span>
                  ) : null}
                </span>
                <span className="sr-only">
                  {selected ? t('pick.pickNumber', { n: order }) : ''}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <div className="sticky bottom-20 flex flex-col gap-2 rounded-2xl bg-cream/95 py-2 backdrop-blur">
        <p role="status" className="text-center text-sm text-muted">
          {full
            ? t('pick.full', { max: decision.maxPicks })
            : t('pick.count', { count: picked.length, max: decision.maxPicks })}
        </p>
        <Button disabled={picked.length === 0 || busy} onClick={() => onLockIn(picked)}>
          {t('pick.lockIn')}
        </Button>
      </div>
    </div>
  )
}
