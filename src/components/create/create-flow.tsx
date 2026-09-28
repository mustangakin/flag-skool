'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createCommunity } from '@/actions/create-community'
import {
  PLAN_LIST,
  PLATFORM_PLANS,
  TRIAL_DAYS,
  planPriceKobo,
  type PlanId,
  type PlanInterval,
  type PlatformPlan,
} from '@/lib/plans'
import { formatNaira, slugify } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { fieldControlClasses, fieldLabelClasses } from '@/components/ui/field'

const CheckIcon = () => (
  <svg viewBox="0 0 20 20" fill="none" className="size-4 shrink-0 text-success" aria-hidden>
    <path d="M4 10.5l4 4 8-9" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const CrossIcon = () => (
  <svg viewBox="0 0 20 20" fill="none" className="size-4 shrink-0 text-fg-subtle" aria-hidden>
    <path d="M6 6l8 8M14 6l-8 8" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
  </svg>
)

function priceLabel(planId: PlanId, interval: PlanInterval): string {
  const kobo = planPriceKobo(planId, interval)
  const perMonth = interval === 'yearly' ? kobo / 12 : kobo
  return formatNaira(perMonth)
}

function IntervalToggle({
  interval,
  onChange,
}: {
  interval: PlanInterval
  onChange: (next: PlanInterval) => void
}) {
  return (
    <div className="inline-flex items-center gap-1 rounded-pill border border-border bg-surface-2 p-1">
      {(['monthly', 'yearly'] as const).map((option) => {
        const active = option === interval
        return (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            className={`flex items-center gap-2 rounded-pill px-4 py-2 text-sm font-semibold transition-colors ${
              active ? 'bg-accent text-accent-fg' : 'text-fg-muted hover:text-fg'
            }`}
          >
            {option === 'monthly' ? 'Monthly' : 'Yearly'}
            {option === 'yearly' && (
              <span
                className={`rounded-pill px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide ${
                  active ? 'bg-accent-fg/15 text-accent-fg' : 'bg-success/15 text-success'
                }`}
              >
                2 months free
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

function PlanCard({
  plan,
  interval,
  featured,
  onSelect,
}: {
  plan: PlatformPlan
  interval: PlanInterval
  featured: boolean
  onSelect: (id: PlanId) => void
}) {
  return (
    <div
      className={`relative flex flex-col rounded-card border bg-surface p-6 transition-shadow ${
        featured ? 'border-accent shadow-pop ring-1 ring-accent' : 'border-border shadow-card'
      }`}
    >
      {featured && (
        <span className="absolute -top-3 left-6 rounded-pill bg-accent px-3 py-1 text-[0.65rem] font-bold uppercase tracking-wide text-accent-fg">
          Most popular
        </span>
      )}
      <h3 className="text-lg font-bold text-fg">{plan.name}</h3>
      <p className="mt-1 text-sm text-fg-muted">{plan.tagline}</p>

      <div className="mt-5 flex items-baseline gap-1">
        <span className="text-4xl font-extrabold tracking-tight text-fg">{priceLabel(plan.id, interval)}</span>
        <span className="text-sm font-medium text-fg-muted">/month</span>
      </div>
      <p className="mt-1 h-4 text-xs text-fg-subtle">
        {interval === 'yearly' ? `${formatNaira(planPriceKobo(plan.id, 'yearly'))} billed yearly` : ''}
      </p>

      <ul className="mt-5 flex flex-col gap-2.5">
        {plan.features.map((feature) => (
          <li
            key={feature.label}
            className={`flex items-center gap-2.5 text-sm ${feature.included ? 'text-fg' : 'text-fg-subtle'}`}
          >
            {feature.included ? <CheckIcon /> : <CrossIcon />}
            {feature.label}
          </li>
        ))}
      </ul>

      <div className="mt-6 pt-2">
        <Button
          variant={featured ? 'primary' : 'secondary'}
          size="lg"
          className="w-full"
          onClick={() => onSelect(plan.id)}
        >
          Try for free
        </Button>
      </div>
    </div>
  )
}

function chargeDate(): string {
  const d = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000)
  return d.toLocaleDateString('en-NG', { month: 'short', day: 'numeric', year: 'numeric' })
}

function CreateModal({
  planId,
  interval,
  onClose,
  onChangePlan,
}: {
  planId: PlanId
  interval: PlanInterval
  onClose: () => void
  onChangePlan: () => void
}) {
  const plan = PLATFORM_PLANS[planId]
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const previewSlug = useMemo(() => slugify(name).slice(0, 32).replace(/^-+|-+$/g, ''), [name])
  const canSubmit = name.trim().length >= 2

  function submit() {
    if (!canSubmit) return
    setError(null)
    startTransition(async () => {
      const result = await createCommunity({ name: name.trim(), plan: planId, interval })
      if (result.success) {
        router.push(`/${result.slug}/community`)
      } else {
        setError(result.error)
      }
    })
  }

  return (
    <Modal open onClose={onClose} title={`Create your community`}>
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-fg">Start your community</h2>
            <p className="mt-1 text-sm text-fg-muted">
              {TRIAL_DAYS}-day free trial of{' '}
              <span className="font-semibold text-fg">
                {plan.name} — {priceLabel(planId, interval)}/month
              </span>{' '}
              <button type="button" onClick={onChangePlan} className="font-semibold text-link hover:underline">
                (change)
              </button>
            </p>
          </div>
        </div>

        <label className="mt-6 block">
          <span className={`${fieldLabelClasses} mb-1.5 flex items-center justify-between`}>
            Community name <span className="text-caption font-normal tabular-nums text-fg-subtle">{name.length} / 50</span>
          </span>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 50))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit()
            }}
            placeholder="e.g. Naija Founders"
            className={`${fieldControlClasses} h-11 w-full px-4 md:text-sm`}
          />
        </label>

        <p className="mt-2 text-xs text-fg-subtle">
          Your URL: <span className="text-link">flagskool.com/{previewSlug || 'your-community'}</span>
        </p>

        <div className="mt-5 rounded-card border border-dashed border-border bg-surface-2/60 px-4 py-3 text-xs text-fg-muted">
          Your 1st charge will be on <span className="font-semibold text-fg">{chargeDate()}</span> for{' '}
          <span className="font-semibold text-fg">{formatNaira(planPriceKobo(planId, interval))}</span>
          {interval === 'yearly' ? '/year' : '/month'}. Cancel anytime before then and you won&apos;t be charged.
        </div>

        {error && <p className="mt-3 text-sm text-danger">{error}</p>}

        <div className="mt-6 flex items-center justify-end gap-3">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} isLoading={isPending} disabled={!canSubmit}>
            Create community
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export function CreateFlow() {
  const [interval, setInterval] = useState<PlanInterval>('monthly')
  const [selectedPlan, setSelectedPlan] = useState<PlanId | null>(null)

  return (
    <div>
      <header className="mb-8 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-fg sm:text-4xl">Choose your plan</h1>
        <p className="mt-2 text-fg-muted">
          Start free for {TRIAL_DAYS} days. No charge until your trial ends — cancel anytime.
        </p>
        <div className="mt-6 flex justify-center">
          <IntervalToggle interval={interval} onChange={setInterval} />
        </div>
      </header>

      <div className="mx-auto grid max-w-3xl gap-6 sm:grid-cols-2">
        {PLAN_LIST.map((plan) => (
          <PlanCard
            key={plan.id}
            plan={plan}
            interval={interval}
            featured={plan.id === 'pro'}
            onSelect={setSelectedPlan}
          />
        ))}
      </div>

      {selectedPlan && (
        <CreateModal
          planId={selectedPlan}
          interval={interval}
          onClose={() => setSelectedPlan(null)}
          onChangePlan={() => setSelectedPlan(null)}
        />
      )}
    </div>
  )
}
