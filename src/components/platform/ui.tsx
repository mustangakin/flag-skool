import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { TrendingUp } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { RiskSignal } from '@/lib/platform/signals'

/** Small presentational pieces shared by the platform console pages (DESIGN.md primitives). */

/** A hairline stat grid (DESIGN.md: "stat groups are a hairline grid, not KPI tiles"). */
export function StatGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-border bg-border md:grid-cols-4">
      {children}
    </div>
  )
}

/**
 * One figure in a StatGrid: small icon + label on top, the number set in the
 * display face, then an optional positive trend chip and/or a quiet hint.
 */
export function StatCell({
  label,
  value,
  hint,
  icon: Icon,
  trend,
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon?: LucideIcon
  /** Short "+40 this week" style growth note; shown as a chip when present. */
  trend?: string | null
}) {
  return (
    <div className="flex flex-col bg-surface p-4 sm:p-5">
      <span className="flex items-center gap-1.5 text-caption text-fg-muted">
        {Icon && <Icon size={14} aria-hidden className="text-fg-subtle" />}
        {label}
      </span>
      <span className="stat mt-2 text-stat text-fg">{value}</span>
      {(trend || hint) && (
        <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
          {trend && (
            <span className="inline-flex h-5 items-center gap-1 rounded-md bg-success/12 px-1.5 text-caption font-semibold tabular-nums text-success">
              <TrendingUp size={12} aria-hidden />
              {trend}
            </span>
          )}
          {hint && <span className="text-caption text-fg-subtle">{hint}</span>}
        </span>
      )}
    </div>
  )
}

/** A tinted icon tile for list rows: neutral by default, red-tinted when it needs action. */
export function IconTile({ icon: Icon, tone = 'neutral' }: { icon: LucideIcon; tone?: 'neutral' | 'alert' | 'ok' }) {
  const tones = {
    neutral: 'bg-surface-2 text-fg-muted',
    alert: 'bg-danger/10 text-danger',
    ok: 'bg-success/12 text-success',
  }
  return (
    <span className={`grid size-9 place-items-center rounded-lg ${tones[tone]}`}>
      <Icon size={18} aria-hidden />
    </span>
  )
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 mt-10 flex items-baseline justify-between gap-4">
      <h2 className="text-title-sm font-semibold text-fg">{children}</h2>
      {action}
    </div>
  )
}

const STATUS_VARIANT: Record<string, 'published' | 'archived' | 'default'> = {
  active: 'published',
  success: 'published',
  flagged: 'archived',
  failed: 'archived',
  reversed: 'archived',
}

const STATUS_LABEL: Record<string, string> = {
  active: 'Active',
  flagged: 'Flagged',
  removed: 'Removed',
  pending: 'Starting',
  processing: 'Sending',
  success: 'Paid',
  failed: 'Failed',
  reversed: 'Reversed',
}

/** Status as a Badge: semantic colour always paired with its word. */
export function StatusPill({ status }: { status: string }) {
  return <Badge variant={STATUS_VARIANT[status] ?? 'default'}>{STATUS_LABEL[status] ?? status}</Badge>
}

export function SignalList({ signals }: { signals: RiskSignal[] }) {
  if (signals.length === 0) return <span className="text-caption text-fg-subtle">None</span>
  return (
    <ul className="flex flex-wrap gap-1">
      {signals.map((s) => (
        <li
          key={s.key}
          className={`inline-flex h-6 items-center rounded-md px-2 text-caption font-semibold ${
            s.severity === 'high' ? 'bg-danger/10 text-danger' : 'bg-surface-2 text-fg-muted'
          }`}
        >
          {s.label}
        </li>
      ))}
    </ul>
  )
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export const AUDIT_LABEL: Record<string, string> = {
  flag: 'Flagged',
  unflag: 'Cleared flag',
  remove: 'Removed',
  restore: 'Restored',
  payout_initiated: 'Payout started',
  payout_failed: 'Payout failed',
  payout_marked_success: 'Payout marked paid',
}
