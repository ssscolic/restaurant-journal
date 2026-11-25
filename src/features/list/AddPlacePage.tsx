import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Restaurant } from '@/domain/types'
import { useServices } from '@/hooks/services'
import { ManualTab } from './ManualTab'
import { useListScope } from './scope'
import { SearchTab } from './SearchTab'
import { useWishlist } from './useWishlist'

type Tab = 'search' | 'manual'

export default function AddPlacePage() {
  const { t } = useTranslation()
  const { wishlist } = useServices()
  const scope = useListScope()
  const navigate = useNavigate()
  const { entries, reload } = useWishlist(scope.coupleId)
  const [tab, setTab] = useState<Tab>('search')
  const [prefillName, setPrefillName] = useState('')

  const onListIds = new Set((entries ?? []).map((e) => e.restaurant.id))

  async function addExisting(r: Restaurant) {
    await wishlist.add({ coupleId: scope.coupleId, restaurantId: r.id, addedBy: scope.actor })
    await reload()
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'search', label: t('add.tabSearch') },
    { id: 'manual', label: t('add.tabManual') },
  ]

  return (
    <div className="flex flex-col gap-5 pt-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl">{t('add.title')}</h1>
        <Link
          to={scope.listPath}
          className="inline-flex min-h-11 items-center rounded-xl px-3 font-medium text-clay hover:bg-sand hover:text-clay-dark"
        >
          {t('add.done')}
        </Link>
      </div>

      <div role="tablist" aria-label={t('add.title')} className="flex rounded-2xl bg-sand p-1">
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            onClick={() => setTab(id)}
            className={`min-h-11 flex-1 rounded-xl px-2 text-sm font-medium ${
              tab === id ? 'bg-white text-ink shadow-sm' : 'text-muted'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'search' ? (
          <SearchTab
            onListIds={onListIds}
            onAdd={addExisting}
            onAddManually={(name) => {
              setPrefillName(name)
              setTab('manual')
            }}
          />
        ) : (
          <ManualTab
            scope={scope}
            initialName={prefillName}
            onDone={() => navigate(scope.listPath)}
          />
        )}
      </div>
    </div>
  )
}
