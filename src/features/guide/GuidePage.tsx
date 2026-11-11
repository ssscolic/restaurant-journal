import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Switch } from '@/components/ui/Switch'
import { TextField } from '@/components/ui/TextField'
import type { Guide, GuidePatch, PublicGuide } from '@/domain/types'
import { useLiveRefresh } from '@/features/decide/hooks'
import { useServices } from '@/hooks/services'
import { useSession } from '@/hooks/session'
import { GuideView } from './GuideView'

/** The owner's guide: set the title, choose what to show, turn sharing on, and preview it. */
export default function GuidePage() {
  const { t } = useTranslation()
  const { guides, events } = useServices()
  const { couple } = useSession()
  const coupleId = couple?.id ?? ''

  const [guide, setGuide] = useState<Guide | null>(null)
  const [preview, setPreview] = useState<PublicGuide | null>(null)
  const [titleDraft, setTitleDraft] = useState('')
  const [copied, setCopied] = useState(false)
  const [titleSaved, setTitleSaved] = useState(false)
  const titleLoaded = useRef(false)
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  const refresh = useCallback(async () => {
    if (!coupleId) return
    const [g, p] = await Promise.all([guides.getForCouple(coupleId), guides.preview(coupleId)])
    setGuide(g)
    setPreview(p)
  }, [guides, coupleId])

  useLiveRefresh(refresh, 5000)

  // Fill the title field once, so polling never overwrites what is being typed.
  useEffect(() => {
    if (guide && !titleLoaded.current) {
      titleLoaded.current = true
      setTitleDraft(guide.title ?? '')
    }
  }, [guide])

  if (!couple || !guide || !preview) {
    return (
      <p role="status" className="pt-4 text-muted">
        {t('common.loading')}
      </p>
    )
  }

  const url = `${window.location.origin}/g/${guide.slug}`
  const apply = async (patch: GuidePatch) => {
    setGuide(await guides.update(coupleId, patch))
    setPreview(await guides.preview(coupleId))
  }

  async function saveTitle(e: FormEvent) {
    e.preventDefault()
    await apply({ title: titleDraft })
    setTitleSaved(true)
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      return // the link is visible and selectable in the field
    }
    events.track({ name: 'guide_shared', coupleId, actor: 'owner', props: { via: 'copy' } })
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function share() {
    try {
      await navigator.share({ title: guide?.title ?? t('guide.defaultTitle'), text: t('guide.sharing.shareText'), url })
      events.track({ name: 'guide_shared', coupleId, actor: 'owner', props: { via: 'share' } })
    } catch {
      /* the share sheet was closed */
    }
  }

  return (
    <div className="flex flex-col gap-6 pt-4">
      <h1 className="text-3xl">{t('guide.pageTitle')}</h1>

      <section className="flex flex-col gap-3 rounded-3xl border border-line bg-white p-6" aria-labelledby="share-title">
        <h2 id="share-title" className="text-xl">{t('guide.sharing.title')}</h2>
        <Switch checked={guide.isPublic} onChange={(isPublic) => void apply({ isPublic })}>
          {t('guide.sharing.toggle')}
        </Switch>

        {guide.isPublic ? (
          <>
            <input
              readOnly
              aria-label={t('guide.sharing.linkLabel')}
              value={url}
              onFocus={(e) => e.currentTarget.select()}
              className="min-h-12 rounded-2xl border border-line bg-cream px-4 text-sm text-muted"
            />
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => void copy()}>
                {copied ? t('guide.sharing.copied') : t('guide.sharing.copy')}
              </Button>
              {canShare ? <Button onClick={() => void share()}>{t('guide.sharing.share')}</Button> : null}
            </div>
            <button
              type="button"
              className="min-h-11 self-start text-sm text-muted underline underline-offset-2"
              onClick={() => {
                if (window.confirm(t('guide.sharing.newLinkConfirm'))) void guides.regenerateSlug(coupleId).then(setGuide)
              }}
            >
              {t('guide.sharing.newLink')}
            </button>
            <p className="text-xs text-muted">{t('guide.sharing.demoNote')}</p>
          </>
        ) : (
          <p className="text-muted">{t('guide.sharing.off')}</p>
        )}
        <p className="text-sm text-muted">{t('guide.sharing.privacy')}</p>
      </section>

      <section className="flex flex-col gap-4 rounded-3xl border border-line bg-white p-6" aria-labelledby="details-title">
        <h2 id="details-title" className="text-xl">{t('guide.details.title')}</h2>
        <form onSubmit={saveTitle} className="flex flex-col gap-3" noValidate>
          <TextField
            label={t('guide.details.titleLabel')}
            value={titleDraft}
            maxLength={60}
            autoComplete="off"
            placeholder={t('guide.defaultTitle')}
            onChange={(e) => {
              setTitleDraft(e.target.value)
              setTitleSaved(false)
            }}
          />
          <div className="flex items-center gap-3">
            <Button type="submit" className="w-auto! px-6">{t('common.save')}</Button>
            <span role="status" className="text-sm text-olive">{titleSaved ? t('budget.settings.saved') : ''}</span>
          </div>
        </form>
        <div className="flex flex-col gap-1">
          <Switch checked={guide.showDishNotes} onChange={(showDishNotes) => void apply({ showDishNotes })}>
            {t('guide.details.showTips')}
          </Switch>
          <p className="text-sm text-muted">{t('guide.details.showTipsHint')}</p>
        </div>
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="preview-title">
        <h2 id="preview-title" className="text-xl">{t('guide.preview.title')}</h2>
        {preview.placeCount === 0 ? (
          <div className="flex flex-col gap-3 rounded-3xl border border-dashed border-line bg-white/60 p-6">
            <h3 className="text-xl">{t('guide.empty.title')}</h3>
            <p className="text-muted">{t('guide.empty.body')}</p>
            <Link to="/log" className="inline-flex min-h-11 items-center font-medium text-clay underline underline-offset-2">
              {t('guide.empty.cta')}
            </Link>
          </div>
        ) : (
          <GuideView guide={preview} titleAs="h3" />
        )}
      </section>
    </div>
  )
}
