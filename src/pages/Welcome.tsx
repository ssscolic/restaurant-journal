import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { brand } from '@/config/brand'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'
import { useServices } from '@/hooks/services'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Welcome() {
  const { t } = useTranslation()
  const { auth } = useServices()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!EMAIL.test(email.trim())) {
      setError(t('welcome.emailInvalid'))
      return
    }
    setError(undefined)
    setBusy(true)
    try {
      await auth.signInWithEmail(email)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-8 px-6 py-10">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <span className="font-display text-2xl text-clay">{brand.name}</span>
          <LanguageSwitch />
        </div>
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
          <Button variant="secondary" disabled>
            {t('welcome.google')}
          </Button>
        ) : null}
        {brand.auth.apple ? (
          <Button variant="secondary" disabled>
            {t('welcome.apple')}
          </Button>
        ) : null}
        <p className="text-sm text-muted">{t('welcome.socialLater')}</p>
      </div>

      <p className="rounded-2xl bg-sand px-4 py-3 text-sm text-muted">{t('welcome.demoNote')}</p>
    </div>
  )
}
