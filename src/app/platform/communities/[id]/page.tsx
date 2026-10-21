import { GraduationCap, HandCoins, Hourglass, MessageSquare, Send, Tag, Users, Wallet } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getCommunityDetail } from '@/lib/platform/queries'
import { payoutBlockedReason } from '@/lib/platform/payout-eligibility'
import { formatNaira } from '@/lib/utils'
import { PageHeader } from '@/components/ui/page-header'
import { ModerationPanel } from '@/components/platform/moderation-panel'
import { DisburseButton, ResolvePayoutControls } from '@/components/platform/payout-controls'
import {
  AUDIT_LABEL,
  SectionTitle,
  SignalList,
  StatCell,
  StatGrid,
  StatusPill,
  formatDate,
  formatDateTime,
} from '@/components/platform/ui'

export const dynamic = 'force-dynamic'

export default async function PlatformCommunityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const c = await getCommunityDetail(id)
  if (!c) notFound()

  const blocked = payoutBlockedReason({
    status: c.status,
    hasPayoutBank: c.payout.connected,
    availableKobo: c.balance.availableKobo,
  })

  return (
    <div>
      <Link href="/platform/communities" className="text-sm text-link hover:underline">
        ← All communities
      </Link>

      <PageHeader
        className="mt-3"
        title={c.name}
        description={
          <>
            /{c.slug} · created {formatDate(c.createdAt)} · {c.plan} plan ({c.subscriptionStatus ?? 'no subscription'})
            {c.discoveryListed && ' · listed in Discover'}
          </>
        }
        actions={
          <>
            <StatusPill status={c.status} />
            {c.status !== 'removed' && (
              <Link href={`/${c.slug}`} className="text-sm text-link hover:underline" target="_blank">
                Open public page
              </Link>
            )}
          </>
        }
      />

      {c.status === 'flagged' && c.flagReason && (
        <p role="status" className="mt-4 rounded-card bg-danger/10 p-3 text-sm text-danger">
          Flagged {c.flaggedAt ? formatDateTime(c.flaggedAt) : ''}: {c.flagReason}
        </p>
      )}
      {c.status === 'removed' && c.removedAt && (
        <p role="status" className="mt-4 rounded-card bg-surface-2 p-3 text-sm text-fg-muted">
          Removed {formatDateTime(c.removedAt)}. Hidden from everyone; all data is kept.
        </p>
      )}

      <SectionTitle>Moderation</SectionTitle>
      {c.isPlatformOwned ? (
        <p className="text-sm text-fg-subtle">Run by Flag Skool. Not moderated here.</p>
      ) : (
        <ModerationPanel communityId={c.id} status={c.status} />
      )}

      <SectionTitle>Risk signals</SectionTitle>
      <SignalList signals={c.signals} />

      <SectionTitle>Owner</SectionTitle>
      <div className="rounded-card border border-border p-4 text-sm">
        <p className="font-semibold text-fg">{c.owner.name ?? 'Unnamed'}</p>
        <p className="text-fg-muted">
          {c.owner.email ?? 'No email'}
          {c.owner.handle && (
            <>
              {' · '}
              <Link href={`/u/${c.owner.handle}`} className="text-link hover:underline">@{c.owner.handle}</Link>
            </>
          )}
          {' · '}joined {formatDate(c.owner.joinedAt)}
        </p>
        <p className="mt-2 text-fg-muted">
          Payout bank:{' '}
          {c.payout.connected
            ? `${c.payout.accountName ?? '—'} (${c.payout.businessName ?? '—'}) ···${c.payout.accountLast4 ?? ''}`
            : 'not connected'}
        </p>
      </div>

      <SectionTitle>Activity</SectionTitle>
      <StatGrid>
        <StatCell icon={Users} label="Active members" value={c.members.active} hint={`${c.members.ended} left`} />
        <StatCell icon={MessageSquare} label="Posts" value={c.content.posts} />
        <StatCell icon={GraduationCap} label="Published courses" value={c.content.publishedCourses} />
        <StatCell icon={Tag} label="Price" value={c.priceKobo > 0 ? formatNaira(c.priceKobo) : 'Free'} />
      </StatGrid>

      <SectionTitle>Owner balance</SectionTitle>
      <StatGrid>
        <StatCell icon={Wallet} label="Available" value={formatNaira(c.balance.availableKobo)} />
        <StatCell icon={Hourglass} label="On hold" value={formatNaira(c.balance.onHoldKobo)} />
        <StatCell icon={Send} label="In flight" value={formatNaira(c.balance.inFlightKobo)} />
        <StatCell icon={HandCoins} label="Paid out" value={formatNaira(c.balance.paidOutKobo)} />
      </StatGrid>
      <div className="mt-3 flex justify-end">
        <DisburseButton communityId={c.id} availableKobo={c.balance.availableKobo} disabledReason={blocked} />
      </div>

      {c.payouts.length > 0 && (
        <ul className="mt-4 divide-y divide-border rounded-card border border-border">
          {c.payouts.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <span className="text-fg-muted">{formatDateTime(p.createdAt)}</span>
              <span className="font-semibold tabular-nums text-fg">{formatNaira(p.amountKobo)}</span>
              <StatusPill status={p.status} />
              {p.failureReason && <span className="w-full text-caption text-fg-subtle">{p.failureReason}</span>}
              {(p.status === 'pending' || p.status === 'processing') && <ResolvePayoutControls payoutId={p.id} />}
            </li>
          ))}
        </ul>
      )}

      <SectionTitle>Audit log</SectionTitle>
      {c.audit.length === 0 ? (
        <p className="text-sm text-fg-subtle">No staff actions yet.</p>
      ) : (
        <ul className="divide-y divide-border rounded-card border border-border">
          {c.audit.map((a) => (
            <li key={a.id} className="px-4 py-3 text-sm">
              <span className="font-semibold text-fg">{AUDIT_LABEL[a.action] ?? a.action}</span>
              <span className="text-fg-subtle"> by {a.actorName} · {formatDateTime(a.createdAt)}</span>
              {a.reason && <p className="text-fg-muted">“{a.reason}”</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
