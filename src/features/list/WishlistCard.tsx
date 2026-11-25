import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { priceLabel } from '@/lib/utils'
import { parseSourceLink } from '@/lib/links'
import type { WishlistEntry } from './useWishlist'

interface Props {
  entry: WishlistEntry
  addedByName: string
  canRemove: boolean
  onSaveNote: (note: string) => Promise<void>
  onRemove: () => void
}

export function WishlistCard({ entry, addedByName, canRemove, onSaveNote, onRemove }: Props) {
  const { t } = useTranslation()
  const { item, restaurant } = entry
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(item.note)
  const [saving, setSaving] = useState(false)

  const link = item.sourceUrl ? parseSourceLink(item.sourceUrl) : null
  const meta = [restaurant.neighborhood, restaurant.cuisine, priceLabel(restaurant.priceLevel)]
    .filter(Boolean)
    .join(' · ')

  async function save() {
    setSaving(true)
    try {
      await onSaveNote(draft)
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <li className="flex flex-col gap-3 rounded-3xl border border-line bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl leading-snug">{restaurant.name}</h2>
          {meta ? <p className="text-sm text-muted">{meta}</p> : null}
        </div>
        {restaurant.source === 'user' ? (
          <span className="shrink-0 rounded-full bg-sand px-2.5 py-1 text-xs font-medium text-muted">
            {t('list.yourFind')}
          </span>
        ) : null}
      </div>

      {editing ? (
        <div className="flex flex-col gap-2">
          <label className="sr-only" htmlFor={`note-${item.id}`}>
            {t('list.note.label')}
          </label>
          <textarea
            id={`note-${item.id}`}
            value={draft}
            maxLength={280}
            rows={2}
            autoFocus
            placeholder={t('list.note.placeholder')}
            onChange={(e) => setDraft(e.target.value)}
            className="rounded-2xl border border-field bg-cream px-4 py-3 text-base"
          />
          <div className="flex gap-2">
            <Button variant="secondary" className="min-h-11" onClick={() => setEditing(false)}>
              {t('common.cancel')}
            </Button>
            <Button className="min-h-11" disabled={saving} onClick={() => void save()}>
              {t('common.save')}
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setDraft(item.note)
            setEditing(true)
          }}
          className="-mx-2 min-h-11 rounded-xl px-2 text-left text-base hover:bg-sand"
        >
          {item.note ? (
            <span>{item.note}</span>
          ) : (
            <span className="text-clay">{t('list.note.add')}</span>
          )}
        </button>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span>{t('list.addedBy', { name: addedByName })}</span>
        <span className="flex items-center gap-3">
          {link ? (
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center font-medium text-clay underline underline-offset-2"
            >
              {t(`list.source.${link.kind}`)}
            </a>
          ) : null}
          {canRemove ? (
            <button
              type="button"
              onClick={onRemove}
              className="inline-flex min-h-11 items-center font-medium text-muted underline underline-offset-2"
            >
              {t('list.remove')}
            </button>
          ) : null}
        </span>
      </div>
    </li>
  )
}
