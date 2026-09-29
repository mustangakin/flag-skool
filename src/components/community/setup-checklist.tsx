'use client'

import Link from 'next/link'
import { Circle, CircleCheck } from 'lucide-react'
import { buttonClasses } from '@/components/ui/button-classes'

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
    <section aria-labelledby="setup-heading" className="overflow-hidden rounded-card border border-border bg-surface">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h2 id="setup-heading" className="text-title-sm font-semibold text-fg">Set up your group</h2>
          <p className="mt-0.5 text-caption text-fg-subtle tabular-nums">
            {done} of {total} done · this card goes away when you finish
          </p>
        </div>
        <div className="hidden w-28 items-center gap-2 sm:flex" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Setup progress">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-3">
            <div className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out" style={{ width: `${pct}%` }} />
          </div>
          <span className="shrink-0 text-caption font-semibold text-fg tabular-nums">{pct}%</span>
        </div>
      </div>

      <ul className="divide-y divide-border">
        {steps.map((step) => (
          <li key={step.key} className="flex min-h-12 items-center gap-3 px-4 py-2">
            {step.done ? (
              <CircleCheck size={18} aria-label="Done" className="shrink-0 text-success" />
            ) : (
              <Circle size={18} aria-hidden className="shrink-0 text-fg-subtle" />
            )}
            <span
              className={`min-w-0 flex-1 truncate text-sm ${
                step.done ? 'text-fg-subtle line-through' : 'text-fg'
              }`}
            >
              {step.label}
            </span>
            {!step.done && (
              <Link
                href={step.href}
                scroll={false}
                className={`shrink-0 ${buttonClasses({ variant: 'secondary', size: 'sm' })}`}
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
