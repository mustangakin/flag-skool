import type { Metadata } from 'next'
import Link from 'next/link'
import { getCurrentCommunity, getCommunityStats, getViewerProfile, getCommunityAdminRole } from '@/lib/community'
import { getMemberCounts, getMembers } from '@/lib/members'
import {
  MEMBER_SORTS,
  MEMBER_STATUSES,
  type MemberFilter,
  type MemberSort,
  type MemberStatus,
} from '@/types/members'
import { Avatar } from '@/components/ui/avatar'
import { Card } from '@/components/ui/card'
import { CommunityInfoCard } from '@/components/community/community-info-card'
import { MemberFilters } from '@/components/community/member-filters'
import { MemberAdminBar } from '@/components/community/member-admin-bar'
import { InviteButton } from '@/components/community/invite-button'
import { ChatButton } from '@/components/chat/chat-button'
import { relativeTime } from '@/lib/time'

export const metadata: Metadata = { title: 'Members — Flag Skool' }

const VALID: MemberFilter[] = ['all', 'admins', 'online']

type PageProps = { searchParams: Promise<{ filter?: string; status?: string; sort?: string }> }

export default async function MembersPage({ searchParams }: PageProps) {
  const { filter: raw, status: rawStatus, sort: rawSort } = await searchParams
  const filter: MemberFilter = VALID.includes(raw as MemberFilter) ? (raw as MemberFilter) : 'all'

  const community = await getCurrentCommunity()
  const viewer = await getViewerProfile()
  if (!community) return null

  const isAdmin = viewer ? (await getCommunityAdminRole(community, viewer.id)) !== null : false
  const status: MemberStatus = MEMBER_STATUSES.includes(rawStatus as MemberStatus)
    ? (rawStatus as MemberStatus)
    : 'active'
  const sort: MemberSort = MEMBER_SORTS.includes(rawSort as MemberSort)
    ? (rawSort as MemberSort)
    : 'oldest'

  const [counts, members, stats] = await Promise.all([
    getMemberCounts(community.id),
    getMembers(community.id, filter, { status, sort, isAdmin }),
    getCommunityStats(community.id),
  ])

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <MemberFilters counts={counts} />
          <InviteButton />
        </div>
        {isAdmin && (
          <div className="mb-4">
            <MemberAdminBar status={status} sort={sort} />
          </div>
        )}

        <Card>
          <ul className="divide-y divide-border">
            {members.map((m) => (
              <li key={m.id} className="flex items-start gap-3 p-4">
                <Avatar src={m.avatarUrl} name={m.name} size="lg" level={m.level} />
                <div className="min-w-0 flex-1">
                  {viewer && viewer.id !== m.id && (
                    <div className="float-right">
                      <ChatButton memberId={m.id} />
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    {m.handle ? (
                      <Link href={`/u/${m.handle}`} className="font-semibold text-fg hover:underline">
                        {m.name}
                      </Link>
                    ) : (
                      <span className="font-semibold text-fg">{m.name}</span>
                    )}
                    {m.handle && <span className="text-xs text-fg-subtle">@{m.handle}</span>}
                    {isAdmin && m.status !== 'active' && (
                      <span className="rounded-pill bg-surface-2 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide text-fg-subtle">
                        {m.status}
                      </span>
                    )}
                  </div>
                  {m.bio && <p className="mt-0.5 line-clamp-2 text-sm text-fg-muted">{m.bio}</p>}
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-subtle">
                    <span className="inline-flex items-center gap-1">
                      <span
                        className={`inline-block size-2 rounded-full ${m.online ? 'bg-online' : 'bg-fg-subtle/40'}`}
                      />
                      {m.online ? 'Online now' : 'Offline'}
                    </span>
                    <span>Joined {relativeTime(m.joinedAt)}</span>
                    {m.location && <span>📍 {m.location}</span>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {members.length === 0 && (
            <p className="p-8 text-center text-sm text-fg-subtle">No members match this filter.</p>
          )}
        </Card>
      </div>

      <aside className="hidden lg:block">
        <div className="sticky top-20">
          <CommunityInfoCard community={community} stats={stats} isAdmin={isAdmin} />
        </div>
      </aside>
    </div>
  )
}
