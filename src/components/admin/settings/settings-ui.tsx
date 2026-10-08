'use client'

import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { buttonClasses } from '@/components/ui/button-classes'
import { fieldControlClasses } from '@/components/ui/field'
import { levelName } from '@/lib/gamification'

/** Skool-style pill switch used across settings tabs. */
export function Toggle({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label?: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? 'bg-accent' : 'bg-border-strong'
      }`}
    >
      <span
        className={`absolute left-0 top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform duration-180 ${
          checked ? 'translate-x-5' : 'translate-x-0.5'
        }`}
      />
    </button>
  )
}

/** Small neutral tag for "Pro" / "Soon" labels. Sentence case, no tracking. */
export function Tag({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'accent' }) {
  return (
    <span
      className={`inline-flex h-5 shrink-0 items-center rounded-md px-1.5 text-caption font-semibold ${
        tone === 'accent' ? 'bg-accent-soft text-link' : 'bg-surface-2 text-fg-muted'
      }`}
    >
      {children}
    </span>
  )
}

/** One setting: icon tile, title and one-line description, with its control on the right. */
export function SettingRow({
  icon: Icon,
  title,
  description,
  children,
  muted = false,
}: {
  icon: LucideIcon
  title: string
  description: string
  children?: ReactNode
  muted?: boolean
}) {
  return (
    <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-fg-muted">
          <Icon size={16} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className={`text-sm font-semibold ${muted ? 'text-fg-muted' : 'text-fg'}`}>{title}</p>
          <p className="text-sm text-fg-subtle">{description}</p>
        </div>
      </div>
      {/* Below the text on phones (aligned with it), to the right from sm up. */}
      {children && <div className="shrink-0 pl-11 sm:pl-0">{children}</div>}
    </div>
  )
}

/** A bordered group of SettingRows separated by hairlines. */
export function SettingGroup({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      {label && <h3 className="text-sm font-semibold text-fg-muted">{label}</h3>}
      <div className="divide-y divide-border rounded-card border border-border">{children}</div>
    </section>
  )
}

/**
 * A "this is a Pro feature" panel shown when a Basic community tries to use a
 * Pro-only setting (custom URL, affiliates). Links to Billing to upgrade.
 */
export function ProUpgradeNotice({ feature, slug }: { feature: string; slug: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface-2 px-4 py-3.5">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-sm font-semibold text-fg">
          <Tag tone="accent">Pro</Tag>
          {feature} is a Pro feature
        </p>
        <p className="mt-0.5 text-sm text-fg-muted">Upgrade to Pro to unlock it and lower your transaction fee to 2.9%.</p>
      </div>
      <a href={`/${slug}/community?settings=billing`} className={buttonClasses({ size: 'sm' })}>
        Upgrade
      </a>
    </div>
  )
}

/**
 * A feature row that isn't available yet: shown so admins know it's coming,
 * with a "Pro" or "Soon" tag instead of a control.
 */
export function LockedRow({
  icon,
  title,
  description,
  badge = 'Pro',
}: {
  icon: LucideIcon
  title: string
  description: string
  badge?: string
}) {
  return (
    <SettingRow icon={icon} title={title} description={description} muted>
      <Tag>{badge}</Tag>
    </SettingRow>
  )
}

/** Level picker (1–9 with level names) for gamification gates. */
const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9]

export function LevelSelect({
  value,
  onChange,
  label,
}: {
  value: number
  onChange: (n: number) => void
  label: string
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className={`${fieldControlClasses} h-9 w-auto shrink-0 px-2 md:text-sm`}
    >
      {LEVELS.map((l) => (
        <option key={l} value={l}>
          Level {l} · {levelName(l)}
        </option>
      ))}
    </select>
  )
}
