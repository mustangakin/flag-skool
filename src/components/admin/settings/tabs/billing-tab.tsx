'use client'

import { useState, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { startCardSetup, finalizeCardSetup, changePlan, cancelSubscription } from '@/actions/admin/billing'
import { usePaystackCheckout, type ConfirmOutcome } from '@/hooks/use-paystack-checkout'
import { PLATFORM_PLANS, planPriceKobo, toPlanId, type PlanInterval } from '@/lib/plans'
import { formatNaira } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import type { CommunitySettings } from '../types'

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-NG', { month: 'short', day: 'numeric', year: 'numeric' })
}

function daysLeftUntil(iso: string | null): number | null {
  if (!iso) return null
  const ms = new Date(iso).getTime() - Date.now()
  return ms > 0 ? Math.ceil(ms / (24 * 60 * 60 * 1000)) : 0
}

export function BillingTab({ community }: { community: CommunitySettings }) {
  const router = useRouter()
  const params = useSearchParams()
  const [saving, startSaving] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const billingFlag = params.get('billing') // 'added' | 'error' from the card-capture redirect
  const activePlan = toPlanId(community.plan)
  const interval: PlanInterval = community.planInterval === 'yearly' ? 'yearly' : 'monthly'
  const daysLeft = daysLeftUntil(community.trialEndsAt)
  const onTrial =
    community.subscriptionStatus === 'trialing' || (!community.hasCard && daysLeft !== null && daysLeft > 0)

  // Card capture confirms differently from a member join: it stores the card
  // authorization and starts the subscription instead of granting access.
  const confirmCard = async (reference: string): Promise<ConfirmOutcome> => {
    const res = await finalizeCardSetup(reference, community.id)
    return res.success ? { status: 'granted' } : { status: 'rejected', reason: res.error }
  }

  const checkout = usePaystackCheckout({ onConfirm: confirmCard })

  function addCard() {
    setError(null)
    checkout.clearError()
    startSaving(async () => {
      const res = await startCardSetup()
      if (!res.success) {
        setError(res.error)
        return
      }
      await checkout.open({ accessCode: res.accessCode, reference: res.reference })
    })
  }

  function selectPlan(planId: 'basic' | 'pro', nextInterval: PlanInterval) {
    setError(null)
    startSaving(async () => {
      const res = await changePlan({ plan: planId, interval: nextInterval })
      if (res.success) router.refresh()
      else setError(res.error)
    })
  }

  function cancel() {
    setError(null)
    startSaving(async () => {
      const res = await cancelSubscription()
      if (res.success) router.refresh()
      else setError(res.error)
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-title-md text-fg">Billing</h2>
        <p className="mt-1 text-sm text-fg-muted">Manage your Flag Skool plan and payment method.</p>
      </div>

      {!community.paystackConfigured && (
        <div className="rounded-card border border-border bg-surface-2 p-4 text-sm text-fg-muted">
          Payments aren&apos;t configured on this environment yet, so plan changes save but no card is charged.
        </div>
      )}

      {billingFlag === 'added' && (
        <p className="rounded-lg bg-success/10 px-4 py-2.5 text-sm font-medium text-success">
          Card saved — your subscription is set up.
        </p>
      )}
      {billingFlag === 'error' && (
        <p className="rounded-lg bg-danger/10 px-4 py-2.5 text-sm font-medium text-danger">
          We couldn&apos;t save your card. Please try again.
        </p>
      )}

      {/* Current status */}
      <div className="rounded-card border border-border bg-surface-2 p-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="font-semibold text-fg">
              {PLATFORM_PLANS[activePlan].name} · {interval === 'yearly' ? 'Yearly' : 'Monthly'}
            </p>
            <p className="mt-0.5 text-sm text-fg-muted">
              {formatNaira(planPriceKobo(activePlan, interval))}
              {interval === 'yearly' ? '/year' : '/month'}
            </p>
          </div>
          <span
            className={`rounded-pill px-3 py-1 text-xs font-bold ${
              community.subscriptionStatus === 'active'
                ? 'bg-success/15 text-success'
                : community.subscriptionStatus === 'past_due'
                  ? 'bg-danger/15 text-danger'
                  : 'bg-surface-3 text-fg-muted'
            }`}
          >
            {onTrial ? `Trial · ${daysLeft}d left` : (community.subscriptionStatus ?? 'inactive')}
          </span>
        </div>
        <p className="mt-3 border-t border-border pt-3 text-xs text-fg-subtle">
          {onTrial
            ? `First charge on ${formatDate(community.trialEndsAt)} unless you cancel.`
            : community.subscriptionStatus === 'active'
              ? 'Your subscription is active and renews automatically.'
              : 'No active subscription.'}
        </p>
      </div>

      {/* Payment method */}
      <div>
        <h3 className="mb-2 text-sm font-semibold text-fg">Payment method</h3>
        {community.hasCard ? (
          <div className="flex items-center justify-between rounded-card border border-border bg-surface p-4">
            <p className="text-sm font-medium text-fg">
              {community.cardBrand?.toUpperCase()} •••• {community.cardLast4}
            </p>
            <Button variant="secondary" size="sm" onClick={addCard} isLoading={saving}>
              Update card
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-card border border-dashed border-border-strong bg-surface p-4">
            <p className="text-sm text-fg-muted">No card on file. Add one before your trial ends.</p>
            <Button size="sm" onClick={addCard} isLoading={saving || checkout.isPaying}>
              Add payment method
            </Button>
          </div>
        )}
      </div>

      {/* Change plan */}
      <div>
        <h3 className="mb-2 text-sm font-semibold text-fg">Plan</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {(['basic', 'pro'] as const).map((planId) => {
            const plan = PLATFORM_PLANS[planId]
            const active = planId === activePlan
            return (
              <div
                key={planId}
                className={`rounded-card border p-4 ${active ? 'border-accent ring-1 ring-accent' : 'border-border'}`}
              >
                <p className="font-bold text-fg">{plan.name}</p>
                <p className="mt-0.5 text-sm text-fg-muted">
                  {formatNaira(plan.monthlyKobo)}/mo · {plan.transactionFeePct}% fee
                </p>
                <div className="mt-3 flex gap-2">
                  <Button
                    variant={active && interval === 'monthly' ? 'primary' : 'secondary'}
                    size="sm"
                    className="flex-1"
                    onClick={() => selectPlan(planId, 'monthly')}
                    isLoading={saving}
                  >
                    Monthly
                  </Button>
                  <Button
                    variant={active && interval === 'yearly' ? 'primary' : 'secondary'}
                    size="sm"
                    className="flex-1"
                    onClick={() => selectPlan(planId, 'yearly')}
                    isLoading={saving}
                  >
                    Yearly
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {(error ?? checkout.error) && <p className="text-sm text-danger">{error ?? checkout.error}</p>}

      {community.subscriptionStatus === 'active' && (
        <div className="border-t border-border pt-4">
          <button type="button" onClick={cancel} className="text-sm font-semibold text-danger hover:underline">
            Cancel subscription
          </button>
        </div>
      )}
    </div>
  )
}
