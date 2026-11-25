import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { brand } from '@/config/brand'
import { Button } from '@/components/ui/Button'
import { PasswordField } from '@/components/ui/PasswordField'
import { TextField } from '@/components/ui/TextField'
import { backend } from '@/data/backend'
import { AuthFailure } from '@/data/errors'
import { useServices } from '@/hooks/services'
import { PASSWORD_MIN, checkPassword } from '@/lib/password'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Mode = 'signin' | 'signup' | 'reset'
type Notice = { kind: 'confirm' | 'reset-sent'; email: string } | null

export default function Welcome() {
  const { t } = useTranslation()
  const { auth } = useServices()
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({})
  const [socialError, setSocialError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  const real = backend === 'supabase'

  function describe(e: unknown): string {
    if (e instanceof AuthFailure) {
      switch (e.kind) {
        case 'invalid_credentials': return t('welcome.invalidCredentials')
        case 'user_exists': return t('welcome.userExists')
        case 'weak_password': return t('welcome.weakPassword')
        case 'email_not_confirmed': return t('welcome.emailNotConfirmed')
        case 'rate_limited': return t('welcome.rateLimited')
        case 'email_not_allowed': return t('welcome.emailNotAllowed')
        case 'provider_disabled': return t('welcome.googleOff')
      }
    }
    return t('welcome.genericFailure')
  }

  function passwordMessage(): string | undefined {
    if (mode === 'signin') return password === '' ? t('welcome.passwordRequired') : undefined
    switch (checkPassword(password)) {
      case 'required': return t('welcome.passwordRequired')
      case 'too_short': return t('welcome.passwordTooShort', { min: PASSWORD_MIN })
      case 'too_long': return t('welcome.passwordTooLong')
      default: return undefined
    }
  }

  function switchMode(next: Mode) {
    setMode(next)
    setPassword('')
    setErrors({})
    setSocialError(undefined)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const next: typeof errors = {}
    if (!EMAIL.test(email.trim())) next.email = t('welcome.emailInvalid')
    if (mode !== 'reset') next.password = passwordMessage()
    setSocialError(undefined)
    if (next.email || next.password) {
      setErrors(next)
      return
    }
    setErrors({})
    setBusy(true)
    try {
      if (mode === 'signin') {
        await auth.signInWithPassword(email, password)
      } else if (mode === 'signup') {
        // 'signed_in' replaces this screen; otherwise the address has to be confirmed first.
        if ((await auth.signUp(email, password)) === 'confirmation_required') {
          setNotice({ kind: 'confirm', email: email.trim() })
        }
      } else {
        await auth.requestPasswordReset(email)
        setNotice({ kind: 'reset-sent', email: email.trim() })
      }
      setPassword('')
    } catch (err) {
      setErrors({ form: describe(err) })
    } finally {
      setBusy(false)
    }
  }

  async function google() {
    setErrors({})
    setSocialError(undefined)
    try {
      await auth.signInWithProvider('google')
    } catch (err) {
      setSocialError(describe(err))
    }
  }

  const shell = (children: React.ReactNode) => (
    <main id="main" tabIndex={-1} className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-8 px-6 py-10 outline-none">
      {children}
    </main>
  )

  const header = (
    <div className="flex items-center justify-between gap-3">
      <span className="font-display text-2xl text-clay">{brand.name}</span>
      <LanguageSwitch />
    </div>
  )

  if (notice) {
    const confirm = notice.kind === 'confirm'
    return shell(
      <>
        <div className="flex flex-col gap-4">
          {header}
          <h1 className="text-4xl leading-tight">
            {confirm ? t('welcome.confirmTitle') : t('welcome.resetSentTitle')}
          </h1>
          <p role="status" className="text-lg text-muted">
            {confirm
              ? t('welcome.confirmBody', { email: notice.email })
              : t('welcome.resetSentBody', { email: notice.email })}
          </p>
          <p className="text-sm text-muted">{t('welcome.checkSpam')}</p>
        </div>
        <Button
          variant="secondary"
          onClick={() => {
            setNotice(null)
            switchMode('signin')
          }}
        >
          {t('welcome.backToSignIn')}
        </Button>
      </>,
    )
  }

  const tabs: { id: 'signin' | 'signup'; label: string }[] = [
    { id: 'signin', label: t('welcome.tabSignIn') },
    { id: 'signup', label: t('welcome.tabSignUp') },
  ]

  return shell(
    <>
      <div className="flex flex-col gap-4">
        {header}
        <h1 className="text-4xl leading-tight">
          {mode === 'reset' ? t('welcome.resetTitle') : t('welcome.title')}
        </h1>
        <p className="text-lg text-muted">
          {mode === 'reset' ? t('welcome.resetBody') : t('welcome.subtitle')}
        </p>
      </div>

      {mode !== 'reset' ? (
        <div role="tablist" aria-label={t('welcome.tabsLabel')} className="flex rounded-2xl bg-sand p-1">
          {tabs.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              onClick={() => switchMode(id)}
              className={`min-h-11 flex-1 rounded-xl px-2 text-base font-medium ${
                mode === id ? 'bg-white text-ink shadow-sm' : 'text-muted'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}

      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <TextField
          label={t('welcome.emailLabel')}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          placeholder={t('welcome.emailPlaceholder')}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        {mode !== 'reset' ? (
          <PasswordField
            label={t('welcome.passwordLabel')}
            name="password"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            hint={mode === 'signup' ? t('welcome.passwordHint', { min: PASSWORD_MIN }) : undefined}
            error={errors.password}
          />
        ) : null}

        {errors.form ? (
          <p role="alert" className="rounded-2xl bg-sand px-4 py-3 text-clay-dark">
            {errors.form}
          </p>
        ) : null}

        <Button type="submit" disabled={busy}>
          {mode === 'signin' ? t('welcome.signIn') : mode === 'signup' ? t('welcome.signUp') : t('welcome.resetSend')}
        </Button>

        {mode === 'signin' ? (
          <button
            type="button"
            onClick={() => switchMode('reset')}
            className="min-h-11 self-center px-3 text-sm text-muted underline underline-offset-2"
          >
            {t('welcome.forgot')}
          </button>
        ) : null}
        {mode === 'reset' ? (
          <button
            type="button"
            onClick={() => switchMode('signin')}
            className="min-h-11 self-center px-3 text-sm text-muted underline underline-offset-2"
          >
            {t('welcome.backToSignIn')}
          </button>
        ) : null}
      </form>

      {mode !== 'reset' ? (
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
      ) : null}

      {!real ? (
        <p className="rounded-2xl bg-sand px-4 py-3 text-sm text-muted">{t('welcome.demoNote')}</p>
      ) : null}
    </>,
  )
}
