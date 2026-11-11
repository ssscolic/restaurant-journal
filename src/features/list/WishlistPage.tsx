import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CheckInPrompt } from '@/features/checkin/CheckInPrompt'
import { ActiveSessionCard } from '@/features/decide/ActiveSessionCard'
import { useServices } from '@/hooks/services'
import { nameOf, useListScope } from './scope'
import { useWishlist } from './useWishlist'
import { WishlistCard } from './WishlistCard'

export default function WishlistPage() {
  const { t } = useTranslation()
  const { wishlist } = useServices()
  const scope = useListScope()
  const { entries, reload } = useWishlist(scope.coupleId)

  return (
    <div className="flex flex-col gap-5 pt-4">
      {/* The partner's link opens here, so a session the owner just started is surfaced first. */}
      {scope.actor === 'partner' ? <ActiveSessionCard /> : null}
      {scope.actor === 'partner' ? <CheckInPrompt /> : null}

      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">{t('list.title')}</h1>
          {entries ? (
            <p className="text-sm text-muted">{t('list.count', { count: entries.length })}</p>
          ) : null}
        </div>
        <Link
          to={scope.addPath}
          className="inline-flex min-h-12 items-center rounded-2xl bg-clay px-5 font-medium text-white hover:bg-clay-dark"
        >
          {t('list.add')}
        </Link>
      </div>

      {entries === null ? (
        <p role="status" className="text-muted">
          {t('common.loading')}
        </p>
      ) : entries.length === 0 ? (
        <section className="flex flex-col gap-2 rounded-3xl border border-dashed border-line bg-white/60 p-6">
          <h2 className="text-xl">{t('list.emptyTitle')}</h2>
          <p className="text-muted">{t('list.emptyBody')}</p>
        </section>
      ) : (
        <ul className="flex flex-col gap-4">
          {entries.map((entry) => (
            <WishlistCard
              key={entry.item.id}
              entry={entry}
              addedByName={nameOf(scope, entry.item.addedBy)}
              // The owner can remove anything; the partner only what they added.
              canRemove={scope.actor === 'owner' || entry.item.addedBy === scope.actor}
              onSaveNote={async (note) => {
                await wishlist.updateNote(entry.item.id, note)
                await reload()
              }}
              onRemove={() => {
                if (window.confirm(t('list.removeConfirm', { name: entry.restaurant.name }))) {
                  void wishlist.remove(entry.item.id).then(reload)
                }
              }}
            />
          ))}
        </ul>
      )}
    </div>
  )
}
