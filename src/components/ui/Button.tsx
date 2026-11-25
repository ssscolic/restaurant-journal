import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost'

const styles: Record<Variant, string> = {
  primary: 'bg-clay text-white hover:bg-clay-dark disabled:bg-clay/50',
  secondary:
    'bg-white text-ink border border-line hover:bg-sand disabled:text-muted/60 disabled:hover:bg-white',
  ghost: 'text-clay hover:bg-sand hover:text-clay-dark disabled:text-muted/60',
}

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-5 text-base font-medium transition-colors disabled:cursor-not-allowed ${styles[variant]} ${className}`}
      {...rest}
    />
  )
}
