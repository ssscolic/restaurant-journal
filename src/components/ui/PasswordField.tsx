import { useId, useState, type InputHTMLAttributes } from 'react'
import { useTranslation } from 'react-i18next'

/**
 * A password input with a show/hide button, which matters on a phone where typos are easy.
 * `autoComplete` tells password managers whether this is an existing password or a new one.
 */
export function PasswordField({
  label,
  error,
  hint,
  autoComplete,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'autoComplete'> & {
  label: string
  error?: string
  hint?: string
  autoComplete: 'current-password' | 'new-password'
}) {
  const { t } = useTranslation()
  const id = useId()
  const [visible, setVisible] = useState(false)
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ')

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className="min-h-12 w-full rounded-2xl border border-field bg-white py-0 pr-14 pl-4 text-base text-ink"
          {...rest}
        />
        <button
          type="button"
          aria-pressed={visible}
          aria-label={visible ? t('welcome.hidePassword') : t('welcome.showPassword')}
          onClick={() => setVisible((v) => !v)}
          className="absolute top-0 right-0 grid size-12 place-items-center rounded-2xl text-muted hover:text-ink"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {visible ? (
              <>
                <path d="M3 3l18 18" />
                <path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 8.5 4.2 9.5 6a11 11 0 0 1-2.6 3.2M6.3 7.6C4.2 9 2.9 10.9 2.5 12c1 1.800 4.500 6 9.500 6 1.300 0 2.500-.3 3.600-.8" />
                <path d="M9.9 10a3 3 0 0 0 4.100 4.100" />
              </>
            ) : (
              <>
                <path d="M2.500 12C3.500 10.200 7 6 12 6s8.500 4.200 9.500 6c-1 1.800-4.500 6-9.500 6s-8.500-4.200-9.500-6z" />
                <circle cx="12" cy="12" r="3" />
              </>
            )}
          </svg>
        </button>
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-clay-dark">
          {error}
        </p>
      ) : null}
    </div>
  )
}
