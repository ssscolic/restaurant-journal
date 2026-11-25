import type { ReactNode } from 'react'

/** A toggle button used for filters. */
export function Chip({
  selected,
  onClick,
  children,
  disabled,
}: {
  selected: boolean
  onClick: () => void
  children: ReactNode
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={`min-h-11 rounded-full border px-4 text-base font-medium transition-colors disabled:opacity-50 ${
        selected
          ? 'border-clay bg-clay text-white'
          : 'border-field bg-white text-ink hover:bg-sand'
      }`}
    >
      {children}
    </button>
  )
}
