import type { ButtonHTMLAttributes, ReactNode } from 'react'

interface PrimaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode
  loading?: boolean
}

export function PrimaryButton({ children, loading = false, className = '', ...props }: PrimaryButtonProps) {
  return (
    <button className={`primary-button ${className}`} disabled={loading || props.disabled} {...props}>
      {loading && <span className="button-spinner" aria-hidden="true" />}
      <span>{loading ? 'Confirmando…' : children}</span>
    </button>
  )
}
