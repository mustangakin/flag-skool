'use client'

import Link from 'next/link'

export type SetupStep = {
  key: string
  label: string
  done: boolean
  href: string
  cta: string
}

/**
 * Skool-style "Set up your group" onboarding card shown to admins on the feed.
 * Every step is auto-detected from real data, so it disappears on its own once
 * the group is set up — there is nothing to dismiss manually.
 */
export function SetupChecklist({ steps }: { steps: SetupStep[] }) {
  const done = steps.filter((s) => s.done).length
  const total = steps.length
  if (done === total) return null

  const pct = Math.round((done / total) * 100)

  return (
    <section className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h2 className="font-bold text-fg">Set up your group</h2>
          <p className="text-xs text-fg-subtle">
            {done} of {total} complete
          </p>
        </div>
        <div className="flex w-28 items-center gap-2">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
          </div>
          <span className="shrink-0 text-xs font-semibold text-fg-muted">{pct}%</span>
        </div>
      </div>

      <ul className="divide-y divide-border">
        {steps.map((step) => (
          <li key={step.key} className="flex items-center gap-3 px-4 py-2.5">
            <span
              aria-hidden
              className={`grid size-5 shrink-0 place-items-center rounded-full text-xs font-bold ${
                step.done ? 'bg-success text-white' : 'border border-border-strong text-transparent'
              }`}
            >
              ✓
            </span>
            <span
              className={`min-w-0 flex-1 truncate text-sm ${
                step.done ? 'text-fg-subtle line-through' : 'font-medium text-fg'
              }`}
            >
              {step.label}
            </span>
            {!step.done && (
              <Link
                href={step.href}
                scroll={false}
                className="shrink-0 rounded-lg border border-border-strong px-3 py-1 text-xs font-semibold text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
              >
                {step.cta}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
