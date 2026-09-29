'use client'

import type { ButtonHTMLAttributes, ReactNode } from 'react'

type PillProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  active?: boolean
  children: ReactNode
}

/**
 * Filter chip for feed categories and member filters. Quiet by default; the
 * active chip inverts to ink so the brand colour stays reserved for actions.
 */
export function Pill({ active = false, className = '', children, ...props }: PillProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-pill px-3.5 text-sm font-medium transition-colors ${
        active
          ? 'bg-fg text-bg'
          : 'border border-border bg-surface text-fg-muted hover:border-border-strong hover:text-fg'
      } ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  )
}
