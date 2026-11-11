import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { brand } from '@/config/brand'
import { Button } from '@/components/ui/Button'
import { useServices } from '@/hooks/services'

interface Props {
  coupleId: string
  sessionId: string
  /** Whose phone this is. */
  acting: 'owner' | 'partner'
  otherName: string
  /** The device is being shared, so "hand back" makes sense. */
  deviceShared: boolean
  onHandOver: () => void
}

/**
 * You've locked in. Your picks are deliberately not shown here: the phone may
 * be handed over next. The owner can send the partner a link or hand the phone over.
 */
export function WaitingPhase({ coupleId, sessionId, acting, otherName, deviceShared, onHandOver }: Props) {
  const { t } = useTranslation()
  const { partners } = useServices()
  const [url, setUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  useEffect(() => {
    if (acting !== 'owner') return
    let active = true
    void partners.getInviteToken(coupleId).then((token) => {
      if (active) setUrl(`${window.location.origin}/p/${token}/decide/${sessionId}`)
    })
    return () => {
      active = false
    }
  }, [partners, coupleId, sessionId, acting])

  async function copy() {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard unavailable: the link is visible and selectable below */
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl">{t('wait.title')}</h1>
        <p role="status" className="text-muted">
          {t('wait.waitingFor', { name: otherName })}
        </p>
      </div>

      {acting === 'owner' ? (
        <section className="flex flex-col gap-3 rounded-3xl border border-line bg-white p-6">
          <h2 className="text-xl">{t('wait.shareTitle', { name: otherName })}</h2>
          <p className="text-muted">{t('wait.shareBody')}</p>
          <input
            readOnly
            aria-label={t('wait.linkLabel', { name: otherName })}
            value={url ?? ''}
            onFocus={(e) => e.currentTarget.select()}
            className="min-h-12 rounded-2xl border border-line bg-cream px-4 text-sm text-muted"
          />
          <div className="flex gap-2">
            <Button variant="secondary" disabled={!url} onClick={() => void copy()}>
              {copied ? t('invite.copied') : t('invite.copy')}
            </Button>
            {canShare ? (
              <Button
                disabled={!url}
                onClick={() =>
                  void navigator
                    .share({ title: brand.name, text: t('wait.shareText'), url: url ?? '' })
                    .catch(() => undefined)
                }
              >
                {t('invite.share')}
              </Button>
            ) : null}
          </div>
          <p className="text-xs text-muted">{t('invite.demoNote')}</p>
        </section>
      ) : null}

      {acting === 'owner' || deviceShared ? (
        <Button variant="secondary" onClick={onHandOver}>
          {acting === 'owner'
            ? t('wait.handOver', { name: otherName })
            : t('wait.handBack', { name: otherName })}
        </Button>
      ) : null}
    </div>
  )
}
