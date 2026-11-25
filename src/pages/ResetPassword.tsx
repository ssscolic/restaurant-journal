import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { brand } from '@/config/brand'
import { Button } from '@/components/ui/Button'
import { PasswordField } from '@/components/ui/PasswordField'
import { AuthFailure } from '@/data/errors'
import { useServices } from '@/hooks/services'
import { useSession } from '@/hooks/session'
import { PASSWORD_MIN, checkPassword } from '@/lib/password'

/**
 * Where the link in a password-reset email lands. Opening the link signs the person in for
 * this one purpose, so all that's left is to choose a new password. A link that has expired or
 * was already used leaves nobody signed in.
 */
export default function ResetPassword() {
  const { t } = useTranslation()
  const { auth } = useServices()
  const { status, user } = useSession()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const problem = checkPassword(password)
    if (problem) {
      setError(
        problem === 'required'
          ? t('welcome.passwordRequired')
          : problem === 'too_short'
            ? t('welcome.passwordTooShort', { min: PASSWORD_MIN })
            : t('welcome.passwordTooLong'),
      )
      return
    }
    setError(undefined)
    setBusy(true)
    try {
      await auth.updatePassword(password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(
        err instanceof AuthFailure && err.kind === 'weak_password'
          ? t('welcome.weakPassword')
          : t('welcome.genericFailure'),
      )
    } finally {
      setBusy(false)
    }
  }

  const shell = (children: React.ReactNode) => (
    <main id="main" tabIndex={-1} className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-8 px-6 py-10 outline-none">
      <div className="flex items-center justify-between gap-3">
        <span className="font-display text-2xl text-clay">{brand.name}</span>
        <LanguageSwitch />
      </div>
      {children}
    </main>
  )

  if (status === 'loading') {
    return shell(
      <p role="status" className="text-muted">
        {t('common.loading')}
      </p>,
    )
  }

  if (!user) {
    return shell(
      <div className="flex flex-col gap-4">
        <h1 className="text-4xl leading-tight">{t('resetPassword.expiredTitle')}</h1>
        <p className="text-lg text-muted">{t('resetPassword.expiredBody')}</p>
        <Link
          to="/welcome"
          className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-clay px-5 font-medium text-white hover:bg-clay-dark"
        >
          {t('resetPassword.requestNew')}
        </Link>
      </div>,
    )
  }

  return shell(
    <>
      <div className="flex flex-col gap-3">
        <h1 className="text-4xl leading-tight">{t('resetPassword.title')}</h1>
        <p className="text-lg text-muted">{t('resetPassword.body', { email: user.email })}</p>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <PasswordField
          label={t('resetPassword.newPassword')}
          name="new-password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint={t('welcome.passwordHint', { min: PASSWORD_MIN })}
          error={error}
        />
        <Button type="submit" disabled={busy}>
          {t('resetPassword.save')}
        </Button>
      </form>
    </>,
  )
}
