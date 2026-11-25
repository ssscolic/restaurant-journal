import { useId, type ReactNode } from 'react'

/** An on/off setting with a visible label. The tappable area is 44px tall even though the track is smaller. */
export function Switch({
  checked,
  onChange,
  children,
  disabled,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  children: ReactNode
  disabled?: boolean
}) {
  const id = useId()
  return (
    <div className="flex min-h-12 items-center justify-between gap-4">
      <span id={id} className="font-medium">
        {children}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="grid h-11 w-16 shrink-0 place-items-center disabled:opacity-50"
      >
        <span
          aria-hidden="true"
          className={`relative block h-8 w-14 rounded-full transition-colors ${checked ? 'bg-olive' : 'bg-field'}`}
        >
          <span
            className={`absolute top-1 size-6 rounded-full bg-white shadow transition-all ${
              checked ? 'left-7' : 'left-1'
            }`}
          />
        </span>
      </button>
    </div>
  )
}
