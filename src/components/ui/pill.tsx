'use client'

import type { ButtonHTMLAttributes, ReactNode } from 'react'

type PillProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  active?: boolean
  children: ReactNode
}

/**
 * Skool-style filter chip: rounded-pill, subtle by default, a solid fill when
 * active. Used for feed categories and member filters.
 */
export function Pill({ active = false, className = '', children, ...props }: PillProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill px-3.5 py-1.5 text-sm font-medium transition-colors ${
        active
          ? 'bg-surface-3 text-fg'
          : 'bg-surface-2 text-fg-muted hover:bg-surface-3 hover:text-fg'
      } ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  )
}
