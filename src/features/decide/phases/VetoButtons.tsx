import { useTranslation } from 'react-i18next'
import type { Participant } from '@/lib/decision/types'

interface Props {
  /** People who can tap a veto on this device (both when the phone is shared). */
  vetoers: Participant[]
  available: Record<Participant, boolean>
  names: Record<Participant, string>
  placeName: string
  disabled?: boolean
  onVeto: (who: Participant) => void
}

/** One veto button per person on this device. Spent vetoes stay visible but disabled. */
export function VetoButtons({ vetoers, available, names, placeName, disabled, onVeto }: Props) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap gap-2">
      {vetoers.map((who) => {
        const left = available[who]
        return (
          <button
            key={who}
            type="button"
            disabled={!left || disabled}
            onClick={() => onVeto(who)}
            aria-label={t('veto.label', { who: names[who], place: placeName })}
            className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-medium text-ink hover:bg-sand disabled:text-muted/70 disabled:hover:bg-transparent"
          >
            {vetoers.length > 1 ? `${names[who]}: ` : ''}
            {left ? t('veto.action') : t('veto.used')}
          </button>
        )
      })}
    </div>
  )
}
