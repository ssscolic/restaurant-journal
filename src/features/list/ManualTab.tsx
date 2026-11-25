import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'
import type { PriceLevel, Restaurant } from '@/domain/types'
import { useServices } from '@/hooks/services'
import { parseSourceLink, type ParsedLink } from '@/lib/links'
import { priceLabel, slugify } from '@/lib/utils'
import type { ListScope } from './scope'

interface Props {
  scope: ListScope
  initialName: string
  /** Called after the place is on the list. */
  onDone: () => void
}

const PRICES: PriceLevel[] = [1, 2, 3]

export function ManualTab({ scope, initialName, onDone }: Props) {
  const { t } = useTranslation()
  const { restaurants, wishlist } = useServices()

  const [link, setLink] = useState('')
  const [name, setName] = useState(initialName)
  const [neighborhood, setNeighborhood] = useState('')
  const [cuisine, setCuisine] = useState('')
  const [price, setPrice] = useState<PriceLevel | null>(null)
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<{ name?: string; link?: string }>({})
  const [busy, setBusy] = useState(false)
  const [suggestions, setSuggestions] = useState<{ neighborhoods: string[]; cuisines: string[] }>({
    neighborhoods: [],
    cuisines: [],
  })
  const [sameName, setSameName] = useState<Restaurant[]>([])

  const parsed: ParsedLink | null = link.trim() ? parseSourceLink(link) : null
  // Results are for the last name searched; hide them once the field is cleared.
  const visibleSameName = slugify(name) ? sameName : []

  // Neighborhood / cuisine suggestions come from what the database already knows.
  useEffect(() => {
    void restaurants.list().then((all) => {
      const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort((a, b) => a.localeCompare(b))
      setSuggestions({
        neighborhoods: uniq(all.map((r) => r.neighborhood)),
        cuisines: uniq(all.map((r) => r.cuisine)),
      })
    })
  }, [restaurants])

  // Warn before creating a duplicate of something we already have.
  useEffect(() => {
    const key = slugify(name)
    if (!key) return
    let active = true
    const timer = setTimeout(() => {
      void restaurants.search(name.trim()).then((found) => {
        if (active) setSameName(found.filter((r) => slugify(r.name) === key))
      })
    }, 200)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [name, restaurants])

  function onLinkChange(value: string) {
    setLink(value)
    const next = value.trim() ? parseSourceLink(value) : null
    // Only fill fields the user hasn't typed in yet.
    if (next?.suggestedName && !name.trim()) setName(next.suggestedName)
    if (next?.kind === 'instagram' && next.handle && !note.trim()) {
      setNote(t('add.sawOn', { handle: next.handle }))
    }
    setErrors((e) => ({ ...e, link: undefined }))
  }

  function validate(): boolean {
    const next: typeof errors = {}
    if (!name.trim()) next.name = t('add.nameRequired')
    if (link.trim() && !parsed) next.link = t('add.linkInvalid')
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function addTo(restaurant: Restaurant) {
    await wishlist.add({
      coupleId: scope.coupleId,
      restaurantId: restaurant.id,
      note,
      sourceUrl: parsed?.url ?? null,
      addedBy: scope.actor,
    })
    onDone()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!validate()) return
    setBusy(true)
    try {
      const created = await restaurants.create(
        {
          name,
          neighborhood,
          cuisine,
          priceLevel: price,
          mapsUrl: parsed?.kind === 'google-maps' ? parsed.url : null,
          instagramUrl: parsed?.kind === 'instagram' ? parsed.url : null,
        },
        scope.coupleId,
      )
      await addTo(created)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <TextField
          label={t('add.linkLabel')}
          type="url"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="https://"
          value={link}
          onChange={(e) => onLinkChange(e.target.value)}
          error={errors.link}
        />
        {parsed && !errors.link ? (
          <p className="text-sm text-olive" role="status">
            {t(
              `add.detected.${parsed.kind === 'instagram' && parsed.handle ? 'instagramHandle' : parsed.kind}`,
              { handle: parsed.handle ?? '' },
            )}
          </p>
        ) : (
          <p className="text-sm text-muted">{t('add.linkHint')}</p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <TextField
          label={t('add.name')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
          autoComplete="off"
        />
        {visibleSameName.map((r) => (
          <div
            key={r.id}
            className="flex items-center justify-between gap-3 rounded-2xl bg-sand px-4 py-3"
          >
            <p className="min-w-0 text-sm">
              {t('add.alreadyKnown', {
                name: r.name,
                where: [r.neighborhood, r.cuisine].filter(Boolean).join(' · '),
              })}
            </p>
            <Button
              variant="secondary"
              className="min-h-11 w-auto! shrink-0 px-4"
              disabled={busy}
              onClick={() => {
                setBusy(true)
                void addTo(r).finally(() => setBusy(false))
              }}
            >
              {t('add.useThis')}
            </Button>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <TextField
            label={t('add.neighborhood')}
            list="neighborhood-options"
            value={neighborhood}
            onChange={(e) => setNeighborhood(e.target.value)}
          />
          <datalist id="neighborhood-options">
            {suggestions.neighborhoods.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </div>
        <div className="flex flex-col gap-1.5">
          <TextField
            label={t('add.cuisine')}
            list="cuisine-options"
            value={cuisine}
            onChange={(e) => setCuisine(e.target.value)}
          />
          <datalist id="cuisine-options">
            {suggestions.cuisines.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">
          {t('add.price')} <span className="font-normal text-muted">({t('add.optional')})</span>
        </legend>
        <div className="flex gap-2">
          {PRICES.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={price === p}
              onClick={() => setPrice(price === p ? null : p)}
              className={`min-h-12 flex-1 rounded-2xl border text-base font-medium ${
                price === p
                  ? 'border-clay bg-clay text-white'
                  : 'border-line bg-white text-ink hover:bg-sand'
              }`}
            >
              {priceLabel(p)}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="add-note" className="text-sm font-medium">
          {t('add.note')} <span className="font-normal text-muted">({t('add.optional')})</span>
        </label>
        <textarea
          id="add-note"
          rows={2}
          maxLength={280}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t('list.note.placeholder')}
          className="rounded-2xl border border-field bg-white px-4 py-3 text-base placeholder:text-muted/70"
        />
      </div>

      <Button type="submit" disabled={busy}>
        {t('add.submit')}
      </Button>
    </form>
  )
}
