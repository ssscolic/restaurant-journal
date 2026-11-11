import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { brand } from '@/config/brand'
import { Button } from '@/components/ui/Button'
import { useServices } from '@/hooks/services'
import { useSession } from '@/hooks/session'

/** Shows the partner's personal link with copy and share buttons. */
export function InviteCard() {
  const { t } = useTranslation()
  const { partners } = useServices()
  const { couple } = useSession()
  const [url, setUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const coupleId = couple?.id

  useEffect(() => {
    if (!coupleId) return
    let active = true
    void partners.getInviteToken(coupleId).then((token) => {
      if (active) setUrl(`${window.location.origin}/p/${token}`)
    })
    return () => {
      active = false
    }
  }, [partners, coupleId])

  if (!couple) return null
  const partner = couple.partner.displayName
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  async function copy() {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      // Clipboard API unavailable (e.g. insecure context): select the text so it can be copied by hand.
      inputRef.current?.select()
      return
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function share() {
    if (!url) return
    try {
      await navigator.share({ title: brand.name, text: t('invite.shareText'), url })
    } catch {
      /* the user closed the share sheet */
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-line bg-white p-6">
      <h2 className="text-xl">{t('invite.title', { partner })}</h2>
      <p className="text-muted">{t('invite.body', { partner })}</p>
      <input
        ref={inputRef}
        readOnly
        aria-label={t('invite.linkLabel', { partner })}
        value={url ?? ''}
        onFocus={(e) => e.currentTarget.select()}
        className="min-h-12 rounded-2xl border border-line bg-cream px-4 text-sm text-muted"
      />
      <div className="flex gap-2">
        <Button variant="secondary" disabled={!url} onClick={() => void copy()}>
          {copied ? t('invite.copied') : t('invite.copy')}
        </Button>
        {canShare ? (
          <Button disabled={!url} onClick={() => void share()}>
            {t('invite.share')}
          </Button>
        ) : null}
      </div>
      <p className="text-xs text-muted" aria-live="polite">
        {copied ? t('invite.copiedNote') : t('invite.demoNote')}
      </p>
    </section>
  )
}
