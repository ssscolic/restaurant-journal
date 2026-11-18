import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { brand } from '@/config/brand'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'
import { backend } from '@/data/backend'
import { AuthFailure } from '@/data/errors'
import { useServices } from '@/hooks/services'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Welcome() {
  const { t } = useTranslation()
  const { auth } = useServices()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string>()
  const [socialError, setSocialError] = useState<string>()
  const [busy, setBusy] = useState(false)
  /** The address a sign-in link was sent to (real backend only). */
  const [sentTo, setSentTo] = useState<string | null>(null)
  const real = backend === 'supabase'

  function describe(e: unknown): string {
    if (e instanceof AuthFailure) {
      if (e.kind === 'rate_limited') return t('welcome.rateLimited')
      if (e.kind === 'email_not_allowed') return t('welcome.emailNotAllowed')
      if (e.kind === 'provider_disabled') return t('welcome.googleOff')
    }
    return t('welcome.sendFailed')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!EMAIL.test(email.trim())) {
      setError(t('welcome.emailInvalid'))
      return
    }
    setError(undefined)
    setSocialError(undefined)
    setBusy(true)
    try {
      await auth.signInWithEmail(email)
      // With the local stand-in the person is signed in already and this screen is replaced.
      setSentTo(email.trim())
    } catch (err) {
      setError(describe(err))
    } finally {
      setBusy(false)
    }
  }

  async function google() {
    setError(undefined)
    setSocialError(undefined)
    try {
      await auth.signInWithProvider('google')
    } catch (err) {
      setSocialError(describe(err))
    }
  }

  const header = (
    <div className="flex items-center justify-between gap-3">
      <span className="font-display text-2xl text-clay">{brand.name}</span>
      <LanguageSwitch />
    </div>
  )

  if (real && sentTo) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-8 px-6 py-10">
        <div className="flex flex-col gap-4">
          {header}
          <h1 className="text-4xl leading-tight">{t('welcome.checkEmailTitle')}</h1>
          <p role="status" className="text-lg text-muted">
            {t('welcome.checkEmailBody', { email: sentTo })}
          </p>
          <p className="text-sm text-muted">{t('welcome.checkEmailHint')}</p>
        </div>
        <Button
          variant="secondary"
          onClick={() => {
            setSentTo(null)
            setError(undefined)
          }}
        >
          {t('welcome.useDifferentEmail')}
        </Button>
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-8 px-6 py-10">
      <div className="flex flex-col gap-4">
        {header}
        <h1 className="text-4xl leading-tight">{t('welcome.title')}</h1>
        <p className="text-lg text-muted">{t('welcome.subtitle')}</p>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <TextField
          label={t('welcome.emailLabel')}
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder={t('welcome.emailPlaceholder')}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={error}
        />
        <Button type="submit" disabled={busy}>
          {t('welcome.continueEmail')}
        </Button>
      </form>

      <div className="flex flex-col gap-3">
        {brand.auth.google ? (
          <Button variant="secondary" disabled={!real} onClick={() => void google()}>
            {t('welcome.google')}
          </Button>
        ) : null}
        {brand.auth.apple ? (
          <Button variant="secondary" disabled>
            {t('welcome.apple')}
          </Button>
        ) : null}
        {socialError ? (
          <p role="alert" className="text-sm text-clay-dark">
            {socialError}
          </p>
        ) : null}
        {!real ? <p className="text-sm text-muted">{t('welcome.socialLater')}</p> : null}
      </div>

      {!real ? (
        <p className="rounded-2xl bg-sand px-4 py-3 text-sm text-muted">{t('welcome.demoNote')}</p>
      ) : null}
    </div>
  )
}
