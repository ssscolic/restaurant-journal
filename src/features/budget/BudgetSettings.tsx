import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'
import { useServices } from '@/hooks/services'
import { useSession } from '@/hooks/session'
import { parseAmount } from '@/lib/money'

/** Optional monthly eating-out budget. Only the account owner sees and changes it. */
export function BudgetSettings() {
  const { t } = useTranslation()
  const { couples } = useServices()
  const { couple, reload } = useSession()
  const [value, setValue] = useState(couple?.monthlyBudget ? String(couple.monthlyBudget) : '')
  const [error, setError] = useState(false)
  const [saved, setSaved] = useState(false)

  if (!couple) return null
  const coupleId = couple.id

  async function save(e: FormEvent) {
    e.preventDefault()
    const parsed = parseAmount(value)
    // An empty field removes the budget; zero and nonsense are not budgets.
    if (parsed === 'invalid' || parsed === 0) {
      setError(true)
      setSaved(false)
      return
    }
    setError(false)
    await couples.update(coupleId, { monthlyBudget: parsed })
    await reload()
    setSaved(true)
  }

  return (
    <section className="flex flex-col gap-3" aria-labelledby="budget-settings">
      <h2 id="budget-settings" className="text-lg">{t('budget.settings.title')}</h2>
      <p className="text-sm text-muted">{t('budget.settings.body')}</p>
      <form onSubmit={save} className="flex flex-col gap-3" noValidate>
        <TextField
          label={t('budget.settings.label')}
          inputMode="decimal"
          autoComplete="off"
          placeholder="30000"
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setSaved(false)
          }}
          error={error ? t('budget.settings.invalid') : undefined}
        />
        <div className="flex gap-2">
          <Button type="submit">{t('common.save')}</Button>
          {couple.monthlyBudget !== null ? (
            <Button
              variant="secondary"
              onClick={() => {
                setValue('')
                setSaved(false)
                void couples.update(coupleId, { monthlyBudget: null }).then(reload)
              }}
            >
              {t('budget.settings.remove')}
            </Button>
          ) : null}
        </div>
        <p role="status" className="min-h-5 text-sm text-olive">
          {saved ? t('budget.settings.saved') : ''}
        </p>
      </form>
    </section>
  )
}
