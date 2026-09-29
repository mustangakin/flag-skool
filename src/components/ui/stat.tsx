import type { ReactNode } from 'react'

type StatProps = {
  value: ReactNode
  label: string
  /** Smaller figure for dense rows (sidebars, profile cards). */
  size?: 'md' | 'sm'
  className?: string
}

/** A number set as display type with a small caption under it. Tabular figures. */
export function Stat({ value, label, size = 'md', className = '' }: StatProps) {
  return (
    <div className={`flex flex-col ${className}`.trim()}>
      <span className={size === 'md' ? 'stat text-stat text-fg' : 'stat text-title-md text-fg'}>{value}</span>
      <span className="mt-1.5 text-caption text-fg-muted">{label}</span>
    </div>
  )
}
