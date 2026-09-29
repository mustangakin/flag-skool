import { PLATFORM_PLANS, estimateMonthlyPayout, type PlanId } from '@/lib/plans'
import { formatNaira } from '@/lib/utils'

type PayoutLedgerProps = {
  members: number
  priceKobo: number
  planId: PlanId
}

function Line({ label, value, muted = false }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className={muted ? 'text-sm text-fg-muted' : 'text-sm text-fg'}>{label}</dt>
      <dd className={`text-sm tabular-nums ${muted ? 'text-fg-muted' : 'font-semibold text-fg'}`}>{value}</dd>
    </div>
  )
}

/**
 * The landing page's "warm ledger": a worked example of what a paid community
 * pays out in a month, computed from the real plan prices and fee rates.
 */
export function PayoutLedger({ members, priceKobo, planId }: PayoutLedgerProps) {
  const plan = PLATFORM_PLANS[planId]
  const ledger = estimateMonthlyPayout({ members, priceKobo, planId })

  return (
    <figure className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <figcaption>
        <p className="eyebrow">Example month</p>
        <p className="mt-1 text-title-sm font-semibold text-fg">
          <span className="tabular-nums">{members}</span> members at{' '}
          <span className="tabular-nums">{formatNaira(priceKobo)}</span> a month
        </p>
      </figcaption>

      <dl className="mt-4 divide-y divide-border border-y border-border">
        <Line label="Membership revenue" value={formatNaira(ledger.grossKobo)} />
        <Line label={`Flag Skool fee (${plan.name}, ${plan.transactionFeePct}%)`} value={`−${formatNaira(ledger.feeKobo)}`} muted />
        <Line label={`${plan.name} plan`} value={`−${formatNaira(ledger.planKobo)}`} muted />
      </dl>

      <div className="mt-4 flex items-end justify-between gap-4">
        <p className="text-sm font-semibold text-fg">You keep</p>
        <p className="stat text-stat text-fg">{formatNaira(ledger.keepKobo)}</p>
      </div>
      <p className="mt-3 text-caption text-fg-subtle">
        Before Paystack&rsquo;s processing fee. Paid out to your bank account in naira.
      </p>
    </figure>
  )
}
