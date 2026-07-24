'use client'

import type { ReactNode } from 'react'

/** Skool-style pill switch used across settings tabs. */
export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
        checked ? 'bg-accent' : 'bg-border-strong'
      }`}
    >
      <span
        className={`absolute top-0.5 size-5 rounded-full bg-white transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0.5'
        }`}
      />
    </button>
  )
}

/**
 * A feature row that isn't available yet — shown Skool-faithful but locked with
 * a badge (Pro features and delivery-dependent features land with the paid layer).
 */
export function LockedRow({
  icon,
  title,
  description,
  badge = 'Pro',
}: {
  icon: ReactNode
  title: string
  description: string
  badge?: string
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-surface-2/60 px-4 py-3 opacity-80">
      <span className="text-lg">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-fg">{title}</p>
        <p className="text-xs text-fg-subtle">{description}</p>
      </div>
      <span className="rounded-pill bg-surface-3 px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-wide text-fg-subtle">
        {badge}
      </span>
    </div>
  )
}
