import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import type { Restaurant } from '@/domain/types'
import { useServices } from '@/hooks/services'
import { priceLabel } from '@/lib/utils'

interface Props {
  onListIds: Set<string>
  onAdd: (restaurant: Restaurant) => Promise<void>
  onAddManually: (name: string) => void
}

export function SearchTab({ onListIds, onAdd, onAddManually }: Props) {
  const { t } = useTranslation()
  const { restaurants } = useServices()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Restaurant[] | null>(null)
  const [pending, setPending] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      void restaurants.search(query.trim()).then((found) => {
        if (active) setResults(found.slice(0, 20))
      })
    }, 150)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [query, restaurants])

  async function add(r: Restaurant) {
    setPending(r.id)
    try {
      await onAdd(r)
    } finally {
      setPending(null)
    }
  }

  const trimmed = query.trim()

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="place-search" className="text-sm font-medium">
          {t('add.searchLabel')}
        </label>
        <input
          id="place-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('add.searchPlaceholder')}
          autoComplete="off"
          className="min-h-12 rounded-2xl border border-field bg-white px-4 text-base placeholder:text-muted/70"
        />
      </div>

      {results === null ? null : results.length === 0 ? (
        <p role="status" className="text-muted">
          {t('add.noResults', { query: trimmed })}
        </p>
      ) : (
        <ul className="flex flex-col gap-2" aria-label={t('add.results')}>
          {results.map((r) => {
            const onList = onListIds.has(r.id)
            const meta = [r.neighborhood, r.cuisine, priceLabel(r.priceLevel)]
              .filter(Boolean)
              .join(' · ')
            return (
              <li
                key={r.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{r.name}</p>
                  <p className="truncate text-sm text-muted">{meta}</p>
                </div>
                {onList ? (
                  <span className="shrink-0 rounded-full bg-sand px-3 py-1.5 text-sm font-medium text-olive">
                    ✓ {t('add.onList')}
                  </span>
                ) : (
                  <Button
                    variant="secondary"
                    className="min-h-11 w-auto! shrink-0 px-4"
                    disabled={pending === r.id}
                    aria-label={t('add.addNamed', { name: r.name })}
                    onClick={() => void add(r)}
                  >
                    {t('add.addBtn')}
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <div className="flex flex-col gap-2 rounded-2xl bg-sand p-4">
        <p className="text-sm text-muted">{t('add.cantFind')}</p>
        <Button variant="secondary" onClick={() => onAddManually(trimmed)}>
          {t('add.addYourself')}
        </Button>
      </div>
    </div>
  )
}
