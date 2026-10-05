import type { Metadata } from 'next'
import Link from 'next/link'
import { getCommunityBySlug, getCommunityStats, getViewerProfile, getCommunityAdminRole } from '@/lib/community'
import { getMemberCounts, getMembers } from '@/lib/members'
import {
  MEMBER_SORTS,
  MEMBER_STATUSES,
  type MemberFilter,
  type MemberSort,
  type MemberStatus,
} from '@/types/members'
import { Avatar } from '@/components/ui/avatar'
import { MapPin, Users } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'
import { CommunityInfoCard } from '@/components/community/community-info-card'
import { MemberFilters } from '@/components/community/member-filters'
import { MemberAdminBar } from '@/components/community/member-admin-bar'
import { InviteButton } from '@/components/community/invite-button'
import { ChatButton } from '@/components/chat/chat-button'
import { relativeTime } from '@/lib/time'
import { hasRole } from '@/lib/community-roles'
import { RoleBadge } from '@/components/community/role-badge'
import { MemberRoleMenu } from '@/components/community/member-role-menu'

export const metadata: Metadata = { title: 'Members' }

const VALID: MemberFilter[] = ['all', 'admins', 'online']

type PageProps = {
  params: Promise<{ communitySlug: string }>
  searchParams: Promise<{ filter?: string; status?: string; sort?: string }>
}

export default async function MembersPage({ params, searchParams }: PageProps) {
  const { communitySlug } = await params
  const { filter: raw, status: rawStatus, sort: rawSort } = await searchParams
  const filter: MemberFilter = VALID.includes(raw as MemberFilter) ? (raw as MemberFilter) : 'all'

  const community = await getCommunityBySlug(communitySlug)
  const viewer = await getViewerProfile()
  if (!community) return null

  const viewerRole = viewer ? await getCommunityAdminRole(community, viewer.id) : null
  const isAdmin = hasRole(viewerRole, 'admin')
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
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-5">
        <PageHeader
          title="Members"
          description={`${counts.members.toLocaleString()} ${counts.members === 1 ? 'person' : 'people'} learning together`}
          actions={isAdmin ? <InviteButton /> : undefined}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <MemberFilters counts={counts} />
          {isAdmin && <MemberAdminBar status={status} sort={sort} />}
        </div>

        <section aria-label="Member list" className="rounded-card border border-border bg-surface">
          {members.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Nobody matches this filter"
              description="Try another filter, or invite someone to join."
            />
          ) : (
            <ul className="divide-y divide-border">
              {members.map((m) => (
                <li key={m.id} className="flex items-start gap-3 px-4 py-4 sm:px-5">
                  <Avatar src={m.avatarUrl} name={m.name} size="lg" level={m.level} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <Link href={`/u/${m.handle ?? m.id}`} className="font-semibold text-fg hover:underline">
                        {m.name}
                      </Link>
                      <RoleBadge role={m.role} className="self-center" />
                      {m.handle && <span className="text-caption text-fg-subtle">@{m.handle}</span>}
                      {isAdmin && m.status !== 'active' && (
                        <span className="inline-flex h-5 items-center rounded-md bg-surface-2 px-1.5 text-caption font-medium capitalize text-fg-muted">
                          {m.status}
                        </span>
                      )}
                    </div>
                    {m.bio && <p className="mt-1 line-clamp-2 text-sm text-fg-muted">{m.bio}</p>}
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-fg-subtle">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          aria-hidden
                          className={`size-2 rounded-full ${m.online ? 'bg-online' : 'bg-fg-subtle/40'}`}
                        />
                        {m.online ? 'Online now' : 'Offline'}
                      </span>
                      <span>Joined {relativeTime(m.joinedAt)}</span>
                      {m.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={12} aria-hidden />
                          {m.location}
                        </span>
                      )}
                    </p>
                  </div>
                  {viewer && viewer.id !== m.id && (
                    <div className="flex shrink-0 items-center gap-1">
                      <ChatButton memberId={m.id} />
                      {isAdmin && (
                        <MemberRoleMenu
                          member={{ id: m.id, name: m.name, role: m.role }}
                          actor={{ id: viewer.id, role: viewerRole }}
                        />
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <aside className="hidden lg:block">
        <div className="sticky top-20">
          <CommunityInfoCard community={community} stats={stats} isAdmin={isAdmin} />
        </div>
      </aside>
    </div>
  )
}
