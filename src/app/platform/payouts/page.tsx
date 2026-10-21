import { HandCoins, Hourglass, Landmark } from 'lucide-react'
import Link from 'next/link'
import { getPayoutQueue } from '@/lib/platform/queries'
import { payoutBlockedReason } from '@/lib/platform/payout-eligibility'
import { PAYOUT_HOLD_DAYS } from '@/lib/payouts/ledger'
import { getPaystackBalance, isPaystackConfigured } from '@/lib/paystack'
import { formatNaira } from '@/lib/utils'
import { PageHeader } from '@/components/ui/page-header'
import { DisburseButton, ResolvePayoutControls } from '@/components/platform/payout-controls'
import { SectionTitle, StatCell, StatusPill, formatDateTime } from '@/components/platform/ui'

export const dynamic = 'force-dynamic'

async function paystackNgnBalance(): Promise<number | null> {
  if (!isPaystackConfigured()) return null
  try {
    const balances = await getPaystackBalance()
    return balances.find((b) => b.currency === 'NGN')?.balance ?? null
  } catch {
    return null
  }
}

export default async function PlatformPayoutsPage() {
  const [{ queue, open, recent }, paystackBalance] = await Promise.all([getPayoutQueue(), paystackNgnBalance()])
  const owedKobo = queue.reduce((s, q) => s + q.balance.availableKobo + q.balance.onHoldKobo, 0)

  return (
    <div>
      <PageHeader
        title="Payouts"
        description={`Members pay into Flag Skool's Paystack balance. Each payment is held ${PAYOUT_HOLD_DAYS} days, then the owner's share (after plan and Paystack fees) can be sent. Flagged or removed communities are frozen.`}
      />

      <div className="mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-card border border-border bg-border sm:grid-cols-3">
        <StatCell
          icon={Landmark}
          label="Paystack balance (NGN)"
          value={paystackBalance === null ? '—' : formatNaira(paystackBalance)}
          hint={paystackBalance === null ? 'Paystack not configured or unreachable' : 'Live from Paystack'}
        />
        <StatCell icon={HandCoins} label="Owed to owners" value={formatNaira(owedKobo)} hint="Available + on hold" />
        <StatCell icon={Hourglass} label="Open payouts" value={open.length} hint="Pending or processing" />
      </div>

      <SectionTitle>Balances</SectionTitle>
      <div className="overflow-x-auto rounded-card border border-border bg-surface">
        <table className="w-full min-w-180 text-left text-sm">
          <thead className="border-b border-border text-caption text-fg-subtle">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Community</th>
              <th className="px-4 py-2.5 font-semibold">Status</th>
              <th className="px-4 py-2.5 font-semibold">Available</th>
              <th className="px-4 py-2.5 font-semibold">On hold</th>
              <th className="px-4 py-2.5 font-semibold">Paid out</th>
              <th className="px-4 py-2.5 text-right font-semibold">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {queue.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-fg-subtle">Nothing owed right now.</td>
              </tr>
            )}
            {queue.map((q) => (
              <tr key={q.communityId}>
                <td className="px-4 py-3">
                  <Link href={`/platform/communities/${q.communityId}`} className="font-semibold text-fg hover:underline">
                    {q.communityName}
                  </Link>
                </td>
                <td className="px-4 py-3"><StatusPill status={q.status} /></td>
                <td className="px-4 py-3 font-semibold tabular-nums text-fg">{formatNaira(q.balance.availableKobo)}</td>
                <td className="px-4 py-3 tabular-nums text-fg-muted">{formatNaira(q.balance.onHoldKobo)}</td>
                <td className="px-4 py-3 tabular-nums text-fg-muted">{formatNaira(q.balance.paidOutKobo)}</td>
                <td className="px-4 py-3 text-right">
                  <DisburseButton
                    communityId={q.communityId}
                    availableKobo={q.balance.availableKobo}
                    disabledReason={payoutBlockedReason({
                      status: q.status,
                      hasPayoutBank: q.hasPayoutBank,
                      availableKobo: q.balance.availableKobo,
                    })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {open.length > 0 && (
        <>
          <SectionTitle>Needs attention</SectionTitle>
          <ul className="divide-y divide-border rounded-card border border-border bg-surface">
            {open.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <Link href={`/platform/communities/${p.communityId}`} className="font-semibold text-fg hover:underline">
                  {p.communityName}
                </Link>
                <span className="font-semibold tabular-nums text-fg">{formatNaira(p.amountKobo)}</span>
                <StatusPill status={p.status} />
                <span className="text-caption text-fg-subtle">{formatDateTime(p.createdAt)} · {p.reference}</span>
                {p.failureReason && <span className="w-full text-caption text-fg-subtle">{p.failureReason}</span>}
                <ResolvePayoutControls payoutId={p.id} />
              </li>
            ))}
          </ul>
        </>
      )}

      <SectionTitle>Recent payouts</SectionTitle>
      {recent.length === 0 ? (
        <p className="text-sm text-fg-subtle">No payouts yet.</p>
      ) : (
        <ul className="divide-y divide-border rounded-card border border-border bg-surface">
          {recent.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <span className="text-fg">{p.communityName}</span>
              <span className="font-semibold tabular-nums text-fg">{formatNaira(p.amountKobo)}</span>
              <StatusPill status={p.status} />
              <span className="text-caption text-fg-subtle">{formatDateTime(p.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
