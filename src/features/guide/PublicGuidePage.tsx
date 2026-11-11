import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { brand } from '@/config/brand'
import type { Locale, PublicGuide } from '@/domain/types'
import { LOCALES, setLocale } from '@/i18n'
import { useServices } from '@/hooks/services'
import { GuideView } from './GuideView'

type State = { status: 'loading' } | { status: 'missing' } | { status: 'ready'; guide: PublicGuide }

/** Keeps the public page out of search results: it is for people who were sent the link. */
function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])
}

function LanguageSwitch() {
  const { t, i18n } = useTranslation()
  const short = (l: Locale) => (l === 'en' ? 'EN' : 'SR')
  return (
    <div role="radiogroup" aria-label={t('guide.public.language')} className="flex rounded-full bg-sand p-1">
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={i18n.language === l}
          onClick={() => setLocale(l)}
          className={`min-h-11 min-w-12 rounded-full px-3 text-sm font-medium ${
            i18n.language === l ? 'bg-white shadow-sm' : 'text-muted'
          }`}
        >
          {short(l)}
        </button>
      ))}
    </div>
  )
}

/**
 * The public, read-only guide at /g/<slug>. No account or app needed. It
 * only ever receives the privacy-safe `PublicGuide`.
 */
export default function PublicGuidePage() {
  const { t } = useTranslation()
  const { slug = '' } = useParams()
  const { guides } = useServices()
  const [state, setState] = useState<State>({ status: 'loading' })
  const counted = useRef<string | null>(null)

  useNoIndex()

  useEffect(() => {
    let active = true
    void guides.getPublicBySlug(slug).then((guide) => {
      if (active) setState(guide ? { status: 'ready', guide } : { status: 'missing' })
    })
    return () => {
      active = false
    }
  }, [guides, slug])

  const ready = state.status === 'ready' ? state.guide : null
  const title = ready ? (ready.title ?? t('guide.defaultTitle')) : null

  // The tab title, and one view counted per visit.
  useEffect(() => {
    if (!title) return
    const previous = document.title
    document.title = `${title} · ${brand.name}`
    return () => {
      document.title = previous
    }
  }, [title])

  useEffect(() => {
    if (!ready || counted.current === slug) return
    counted.current = slug
    void guides.recordView(slug)
  }, [ready, guides, slug])

  return (
    <div className="min-h-dvh bg-cream">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 pt-[max(env(safe-area-inset-top),1rem)] pb-12">
        <header className="flex items-center justify-between gap-3">
          <span className="font-display text-xl text-clay">{brand.name}</span>
          <LanguageSwitch />
        </header>

        <main>
          {state.status === 'loading' ? (
            <p role="status" className="text-muted">{t('common.loading')}</p>
          ) : state.status === 'missing' ? (
            <section className="flex flex-col gap-3 py-8">
              <h1 className="text-3xl">{t('guide.public.notFoundTitle')}</h1>
              <p className="text-muted">{t('guide.public.notFoundBody')}</p>
            </section>
          ) : (
            <GuideView guide={state.guide} />
          )}
        </main>

        <footer className="flex flex-col items-center gap-2 border-t border-line pt-6 text-center">
          <p className="text-sm text-muted">{t('guide.public.footer', { appName: brand.name })}</p>
          <Link
            to="/welcome"
            className="inline-flex min-h-11 items-center font-medium text-clay underline underline-offset-2"
          >
            {t('guide.public.cta')}
          </Link>
        </footer>
      </div>
    </div>
  )
}
