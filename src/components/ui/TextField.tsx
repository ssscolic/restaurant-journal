import { useId, type InputHTMLAttributes } from 'react'

export function TextField({
  label,
  error,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="min-h-12 rounded-2xl border border-field bg-white px-4 text-base text-ink placeholder:text-muted/70"
        {...rest}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-clay-dark">
          {error}
        </p>
      ) : null}
    </div>
  )
}
