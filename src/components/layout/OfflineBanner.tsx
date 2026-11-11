import { useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

const isOnline = () => navigator.onLine

/**
 * Tells people when the connection drops. The copy is accurate today because
 * everything lives on the device. When the Supabase backend is connected,
 * change the message to say that changes will be saved once they're back online.
 */
export function OfflineBanner() {
  const { t } = useTranslation()
  const online = useSyncExternalStore(subscribe, isOnline, () => true)
  if (online) return null
  return (
    <div
      role="status"
      className="sticky top-0 z-50 bg-ink px-4 py-2 text-center text-sm text-cream"
    >
      {t('offline.banner')}
    </div>
  )
}
