import Link from 'next/link'
import {
  Banknote,
  CircleCheck,
  Coins,
  Compass,
  Flag,
  HandCoins,
  History,
  Hourglass,
  Layers,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
  Activity,
  CalendarDays,
  Send,
  RotateCcw,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'
import { requirePlatformAdmin } from '@/lib/guards'
import { getPlatformOverview } from '@/lib/platform/queries'
import { formatNaira } from '@/lib/utils'
import { ListRow } from '@/components/ui/list-row'
import { EmptyState } from '@/components/ui/empty-state'
import { CommunityIcon } from '@/components/community/community-icon'
import { ActivityChart } from '@/components/platform/activity-chart'
import {
  AUDIT_LABEL,
  IconTile,
  SectionTitle,
  SignalList,
  StatCell,
  StatGrid,
  StatusPill,
  formatDate,
  formatDateTime,
} from '@/components/platform/ui'

export const dynamic = 'force-dynamic'

function greeting(now: Date): string {
  const h = Number(new Intl.DateTimeFormat('en-NG', { hour: 'numeric', hour12: false, timeZone: 'Africa/Lagos' }).format(now))
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

const AUDIT_ICON: Record<string, LucideIcon> = {
  flag: Flag,
  unflag: ShieldCheck,
  remove: Trash2,
  restore: RotateCcw,
  payout_initiated: Send,
  payout_failed: ShieldAlert,
  payout_marked_success: CircleCheck,
}

const plus = (n: number, period: string) => (n > 0 ? `+${n.toLocaleString()} ${period}` : null)

export default async function PlatformOverviewPage() {
  const [o, ctx] = await Promise.all([getPlatformOverview(), requirePlatformAdmin()])
  const firstName = ctx.ok ? ctx.value.name.split(' ')[0] : 'there'
  const now = new Date()
  const today = now.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Lagos' })

  const a = o.attention
  const attentionTotal = a.flagged + a.risky + a.payoutsReady + a.payoutsStuck
  const attention: { show: boolean; icon: LucideIcon; title: string; meta: string; href: string; count: number }[] = [
    { show: a.flagged > 0, icon: Flag, title: `${a.flagged} flagged ${a.flagged === 1 ? 'community' : 'communities'}`, meta: 'Under review: decide to clear or remove', href: '/platform/communities?status=flagged', count: a.flagged },
    { show: a.risky > 0, icon: ShieldAlert, title: `${a.risky} ${a.risky === 1 ? 'community shows' : 'communities show'} risk signals`, meta: 'Worth a look before they take more payments', href: '/platform/communities?risky=1', count: a.risky },
    { show: a.payoutsReady > 0, icon: HandCoins, title: `${a.payoutsReady} ${a.payoutsReady === 1 ? 'owner is' : 'owners are'} ready to be paid`, meta: 'Balances past the hold window', href: '/platform/payouts', count: a.payoutsReady },
    { show: a.payoutsStuck > 0, icon: Hourglass, title: `${a.payoutsStuck} ${a.payoutsStuck === 1 ? 'payout needs' : 'payouts need'} checking`, meta: 'Pending or processing at Paystack', href: '/platform/payouts', count: a.payoutsStuck },
  ]

  return (
    <div>
      {/* Hero */}
      <header>
        <p className="text-sm text-fg-muted">{today}</p>
        <h1 className="mt-1 text-display-lg text-fg">
          {greeting(now)}, {firstName}
        </h1>
        <p className="mt-2 max-w-2xl text-fg-muted">
          <span className="font-semibold tabular-nums text-fg">{o.activeUsers.d1.toLocaleString()}</span> people were
          active today across <span className="font-semibold tabular-nums text-fg">{o.communities.total}</span>{' '}
          {o.communities.total === 1 ? 'community' : 'communities'}.{' '}
          {attentionTotal === 0 ? 'Nothing needs your attention right now.' : 'A few things need your attention.'}
        </p>
      </header>

      {/* Needs attention */}
      <section className="mt-8 overflow-hidden rounded-card border border-border bg-surface">
        {attentionTotal === 0 ? (
          <ListRow
            leading={<IconTile icon={CircleCheck} tone="ok" />}
            title="All clear"
            meta="No flagged communities, no risk signals, and no payouts waiting."
          />
        ) : (
          <div className="divide-y divide-border">
            {attention
              .filter((item) => item.show)
              .map((item) => (
                <ListRow
                  key={item.title}
                  href={item.href}
                  leading={<IconTile icon={item.icon} tone="alert" />}
                  title={item.title}
                  meta={item.meta}
                />
              ))}
          </div>
        )}
      </section>

      <SectionTitle>People</SectionTitle>
      <StatGrid>
        <StatCell icon={UserPlus} label="Sign-ups" value={o.signups.total.toLocaleString()} trend={plus(o.signups.d7, 'this week')} hint={`${o.signups.d30.toLocaleString()} in 30 days`} />
        <StatCell icon={Activity} label="Active today" value={o.activeUsers.d1.toLocaleString()} hint="Last 24 hours" />
        <StatCell icon={Users} label="Active this week" value={o.activeUsers.d7.toLocaleString()} hint="Last 7 days" />
        <StatCell icon={CalendarDays} label="Active this month" value={o.activeUsers.d30.toLocaleString()} hint="Last 30 days" />
      </StatGrid>

      <div className="mt-4">
        <ActivityChart days={o.dailyActive} />
      </div>

      <SectionTitle
        action={
          <Link href="/platform/communities" className="text-sm font-semibold text-link hover:underline">
            Review all
          </Link>
        }
      >
        Communities
      </SectionTitle>
      <StatGrid>
        <StatCell icon={Layers} label="Created" value={o.communities.total.toLocaleString()} trend={plus(o.communities.d7, 'this week')} hint={`${o.communities.d30} in 30 days`} />
        <StatCell icon={Compass} label="Listed in Discover" value={o.communities.listed.toLocaleString()} hint="Active and public" />
        <StatCell
          icon={Flag}
          label="Flagged"
          value={<Link href="/platform/communities?status=flagged" className="hover:underline">{o.communities.flagged}</Link>}
          hint="Under review"
        />
        <StatCell
          icon={Trash2}
          label="Removed"
          value={<Link href="/platform/communities?status=removed" className="hover:underline">{o.communities.removed}</Link>}
          hint="Soft-deleted, restorable"
        />
      </StatGrid>

      {o.newestCommunities.length > 0 && (
        <div className="mt-4 overflow-hidden rounded-card border border-border bg-surface">
          <p className="border-b border-border px-4 py-2.5 text-caption font-semibold text-fg-muted">Newest communities</p>
          <div className="divide-y divide-border">
            {o.newestCommunities.map((c) => (
              <ListRow
                key={c.id}
                href={`/platform/communities/${c.id}`}
                leading={<CommunityIcon name={c.name} iconPath={c.iconPath} size={36} />}
                title={c.name}
                meta={`${c.ownerName ?? 'Unnamed owner'} · ${formatDate(c.createdAt)}`}
                trailing={
                  <span className="flex items-center gap-2">
                    {c.signals.length > 0 ? (
                      <span className="hidden sm:inline">
                        <SignalList signals={c.signals.slice(0, 1)} />
                      </span>
                    ) : null}
                    <StatusPill status={c.status} />
                  </span>
                }
              />
            ))}
          </div>
        </div>
      )}

      <SectionTitle
        action={
          <Link href="/platform/payouts" className="text-sm font-semibold text-link hover:underline">
            Open payouts
          </Link>
        }
      >
        Money
      </SectionTitle>
      <StatGrid>
        <StatCell icon={Coins} label="Collected" value={formatNaira(o.money.grossKobo)} hint="Successful member payments" />
        <StatCell icon={Banknote} label="Platform fees" value={formatNaira(o.money.platformFeesKobo)} hint="Flag Skool's share" />
        <StatCell icon={HandCoins} label="Paid out to owners" value={formatNaira(o.money.paidOutKobo)} />
        <StatCell
          icon={Hourglass}
          label="Payouts in flight"
          value={<Link href="/platform/payouts" className="hover:underline">{o.money.inFlightPayouts}</Link>}
          hint="Pending or processing"
        />
      </StatGrid>

      <SectionTitle>Recent staff actions</SectionTitle>
      <div className="overflow-hidden rounded-card border border-border bg-surface">
        {o.recentAudit.length === 0 ? (
          <EmptyState
            icon={History}
            title="No staff actions yet"
            description="Flags, removals, restores and payouts show up here with who did them and why."
          />
        ) : (
          <div className="divide-y divide-border">
            {o.recentAudit.map((entry) => (
              <ListRow
                key={entry.id}
                href={entry.communityId ? `/platform/communities/${entry.communityId}` : undefined}
                leading={<IconTile icon={AUDIT_ICON[entry.action] ?? History} />}
                title={
                  <>
                    {AUDIT_LABEL[entry.action] ?? entry.action}
                    {entry.communityName && <span className="font-normal text-fg-muted"> · {entry.communityName}</span>}
                  </>
                }
                meta={`${entry.reason ? `“${entry.reason}” · ` : ''}${entry.actorName}, ${formatDateTime(entry.createdAt)}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
