import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Payouts — Settings' }

export default function PayoutsSettingsPage() {
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold text-fg">Payouts</h1>
        <span className="rounded-pill border border-border bg-surface-2 px-2.5 py-0.5 text-xs font-semibold text-fg-muted">
          Coming soon
        </span>
      </div>
      <p className="text-sm leading-relaxed text-fg-muted">A personal view of every payout across all your communities. Community owners can already connect a bank account and see earnings in their community&apos;s admin settings, under Payouts.</p>
      <p className="mt-4 rounded-card border border-border bg-surface p-4 text-sm text-fg-muted">
        This page is intentionally empty during beta — it&apos;s on our roadmap, not a bug. No need to report it.
      </p>
    </div>
  )
}
