import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Lock, Sparkles } from 'lucide-react'
import { getCommunityBySlug, getViewerProfile, getCommunityAdminRole } from '@/lib/community'
import { hasRole } from '@/lib/community-roles'
import { getDeskActivity, getDeskSummary } from '@/server/agent/activity'
import { PageHeader } from '@/components/ui/page-header'
import { EmptyState } from '@/components/ui/empty-state'
import { Stat } from '@/components/ui/stat'
import { TimeAgo } from '@/components/ui/time-ago'

export const metadata: Metadata = { title: 'Co-Host desk' }

type PageProps = { params: Promise<{ communitySlug: string }> }

const OUTCOME_LABEL: Record<string, string> = {
  answer: 'Answered',
  not_found: 'Not found, flagged',
  refused: 'Declined',
}

const STATUS_LABEL: Record<string, string> = {
  queued: 'Waiting',
  running: 'Answering',
  capped: 'Over a limit',
  failed: 'Failed',
  canceled: 'Canceled',
}

/** Staff view of every Co-Host ask: what was asked, how it went, what it cost. */
export default async function DeskPage({ params }: PageProps) {
  const { communitySlug } = await params
  const community = await getCommunityBySlug(communitySlug)
  const viewer = await getViewerProfile()
  if (!community || !viewer) notFound()

  const role = await getCommunityAdminRole(community, viewer.id)
  if (!hasRole(role, 'moderator')) {
    return (
      <EmptyState
        icon={Lock}
        title="Staff only"
        description="The Co-Host desk is for the community’s owner, admins and moderators."
      />
    )
  }

  const [summary, rows] = await Promise.all([
    getDeskSummary(community.id),
    getDeskActivity(community.id, community.slug),
  ])

  return (
    <div className="mx-auto max-w-[1120px] space-y-8">
      <PageHeader
        title="Co-Host desk"
        description="Every question members asked Co-Host, including private ones. Members only see private answers themselves."
      />

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-border bg-border sm:grid-cols-4">
        {[
          { value: summary.runsThisMonth.toLocaleString(), label: 'Asks this month' },
          { value: summary.answersThisMonth.toLocaleString(), label: 'Answers this month' },
          { value: summary.notFoundThisMonth.toLocaleString(), label: 'Flagged for the team' },
          { value: `$${summary.costThisMonthUsd.toFixed(2)}`, label: 'AI cost this month' },
        ].map((s) => (
          <div key={s.label} className="bg-surface p-4">
            <Stat value={<span className="tabular-nums">{s.value}</span>} label={s.label} size="sm" />
          </div>
        ))}
      </div>

      <section aria-labelledby="desk-activity">
        <h2 id="desk-activity" className="mb-3 text-title-sm text-fg">Activity</h2>
        {rows.length === 0 ? (
          <div className="rounded-card border border-border">
            <EmptyState
              icon={Sparkles}
              title="No questions yet"
              description="When members tag @cohost in a post or comment, each ask shows up here."
            />
          </div>
        ) : (
          <ul className="divide-y divide-border rounded-card border border-border bg-surface">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-start sm:gap-4">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm text-fg">{r.question}</p>
                  <p className="mt-0.5 text-caption text-fg-subtle">
                    {r.askerName} · <TimeAgo iso={r.createdAt} /> · {r.visibility === 'public' ? 'Public' : 'Private'}
                    {r.tools.length > 0 && <> · {r.tools.join(', ')}</>}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-4 text-caption text-fg-muted">
                  <span>{r.outcome ? OUTCOME_LABEL[r.outcome] ?? r.outcome : STATUS_LABEL[r.status] ?? r.status}</span>
                  <span className="tabular-nums">${r.costUsd.toFixed(4)}</span>
                  {r.latencyMs !== null && <span className="tabular-nums">{(r.latencyMs / 1000).toFixed(1)}s</span>}
                  {r.href && (
                    <Link href={r.href} className="font-medium text-link hover:underline">
                      Open
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
