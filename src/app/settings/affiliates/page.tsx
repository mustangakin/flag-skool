import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Affiliates — Settings' }

export default function AffiliatesSettingsPage() {
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold text-fg">Affiliates</h1>
        <span className="rounded-pill border border-border bg-surface-2 px-2.5 py-0.5 text-xs font-semibold text-fg-muted">
          Coming soon
        </span>
      </div>
      <p className="text-sm leading-relaxed text-fg-muted">Earn a commission when people you refer join a paid community. Referral links and earnings tracking aren&apos;t available in beta yet.</p>
      <p className="mt-4 rounded-card border border-border bg-surface p-4 text-sm text-fg-muted">
        This page is intentionally empty during beta — it&apos;s on our roadmap, not a bug. No need to report it.
      </p>
    </div>
  )
}
