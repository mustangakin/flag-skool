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
 * A "this is a Pro feature" panel shown when a Basic community tries to use a
 * Pro-only setting (custom URL, affiliates). Links to Billing to upgrade.
 */
export function ProUpgradeNotice({ feature, slug }: { feature: string; slug: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-accent/40 bg-accent/5 px-4 py-3.5">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-sm font-semibold text-fg">
          <span className="rounded-pill bg-accent px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wide text-accent-fg">
            Pro
          </span>
          {feature} is a Pro feature
        </p>
        <p className="mt-0.5 text-xs text-fg-muted">Upgrade to Pro to unlock it and lower your transaction fee to 2.9%.</p>
      </div>
      <a
        href={`/${slug}/community?settings=billing`}
        className="shrink-0 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover"
      >
        Upgrade
      </a>
    </div>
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
