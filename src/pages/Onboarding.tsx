import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'
import { useSession } from '@/hooks/session'

export default function Onboarding() {
  const { t } = useTranslation()
  const { user, createCouple } = useSession()
  const navigate = useNavigate()
  const [ownerName, setOwnerName] = useState(user?.displayName ?? '')
  const [partnerName, setPartnerName] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!ownerName.trim() || !partnerName.trim()) {
      setError(t('onboarding.required'))
      return
    }
    setBusy(true)
    try {
      await createCouple({ ownerName, partnerName })
      navigate('/', { replace: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <main id="main" tabIndex={-1} className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-8 px-6 py-10 outline-none">
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl">{t('onboarding.title')}</h1>
        <p className="text-muted">{t('onboarding.subtitle')}</p>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <TextField
          label={t('onboarding.yourName')}
          autoComplete="given-name"
          value={ownerName}
          onChange={(e) => setOwnerName(e.target.value)}
        />
        <TextField
          label={t('onboarding.partnerName')}
          value={partnerName}
          onChange={(e) => setPartnerName(e.target.value)}
          error={error}
        />
        <Button type="submit" disabled={busy}>
          {t('onboarding.start')}
        </Button>
      </form>
    </main>
  )
}
