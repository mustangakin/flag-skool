import Link from 'next/link'
import { listCommunitiesForReview } from '@/lib/platform/queries'
import { COMMUNITY_STATUSES } from '@/lib/community-status'
import { formatNaira } from '@/lib/utils'
import { PageHeader } from '@/components/ui/page-header'
import { buttonClasses } from '@/components/ui/button-classes'
import { fieldControlClasses } from '@/components/ui/field'
import { SearchX } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import { CommunityIcon } from '@/components/community/community-icon'
import { SignalList, StatusPill, formatDate } from '@/components/platform/ui'

export const dynamic = 'force-dynamic'

type PageProps = { searchParams: Promise<{ status?: string; q?: string; risky?: string }> }

const STATUS_LABEL: Record<string, string> = { active: 'Active', flagged: 'Flagged', removed: 'Removed' }

export default async function PlatformCommunitiesPage({ searchParams }: PageProps) {
  const { status = 'all', q = '', risky } = await searchParams
  const rows = await listCommunitiesForReview({ status, q, risky: risky === '1' })

  return (
    <div>
      <PageHeader
        title="Communities"
        description="Riskiest first, then newest. Signals point at what to check; they never act on their own."
      />

      <form className="mt-6 flex flex-wrap items-center gap-2" action="/platform/communities">
        <input
          name="q"
          defaultValue={q}
          placeholder="Name, URL or owner"
          aria-label="Search communities"
          className={`${fieldControlClasses} h-11 max-w-60 px-3 md:h-10 md:text-sm`}
        />
        <select
          name="status"
          defaultValue={status}
          aria-label="Status"
          className={`${fieldControlClasses} h-11 w-auto px-3 md:h-10 md:text-sm`}
        >
          <option value="all">All statuses</option>
          {COMMUNITY_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
        <label className="flex h-11 items-center gap-2 text-sm text-fg-muted md:h-10">
          <input type="checkbox" name="risky" value="1" defaultChecked={risky === '1'} className="size-4 accent-fg" /> Risky only
        </label>
        <button type="submit" className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
          Filter
        </button>
      </form>

      <div className="mt-4 overflow-x-auto rounded-card border border-border bg-surface">
        <table className="w-full min-w-215 text-left text-sm">
          <thead className="border-b border-border text-caption text-fg-subtle">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Community</th>
              <th className="px-4 py-2.5 font-semibold">Status</th>
              <th className="px-4 py-2.5 font-semibold">Created</th>
              <th className="px-4 py-2.5 font-semibold">Price</th>
              <th className="px-4 py-2.5 font-semibold">Members</th>
              <th className="px-4 py-2.5 font-semibold">Revenue</th>
              <th className="px-4 py-2.5 font-semibold">Risk signals</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.length === 0 && (
              <tr>
                <td colSpan={7}>
                  <EmptyState icon={SearchX} title="No communities match" description="Try a different name, or clear the status and risk filters." />
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="align-middle transition-colors hover:bg-surface-2">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <CommunityIcon name={r.name} iconPath={r.iconPath} size={36} />
                    <div className="min-w-0">
                      <Link href={`/platform/communities/${r.id}`} className="font-semibold text-fg hover:underline">
                        {r.name}
                      </Link>
                      <p className="text-caption text-fg-subtle">
                        /{r.slug} · {r.ownerName ?? 'Unnamed owner'}
                        {r.discoveryListed && ' · Discover'}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3"><StatusPill status={r.status} /></td>
                <td className="px-4 py-3 text-fg-muted">{formatDate(r.createdAt)}</td>
                <td className="px-4 py-3 tabular-nums text-fg-muted">{r.priceKobo > 0 ? formatNaira(r.priceKobo) : 'Free'}</td>
                <td className="px-4 py-3 tabular-nums text-fg-muted">{r.activeMembers}</td>
                <td className="px-4 py-3 tabular-nums text-fg-muted">{formatNaira(r.revenueKobo)}</td>
                <td className="px-4 py-3"><SignalList signals={r.signals} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
