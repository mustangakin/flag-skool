import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import {
  getCommunityBySlug,
  getCommunityStats,
  getMemberAvatars,
  getViewerProfile,
  getCommunityAdminRole,
} from '@/lib/community'
import { hasRole } from '@/lib/community-roles'
import Link from 'next/link'
import { CalendarDays } from 'lucide-react'
import { getFeed } from '@/actions/posts'
import { getLeaderboard } from '@/actions/leaderboard'
import { getNextUpcomingEvent } from '@/actions/events'
import { CommunityInfoCard } from '@/components/community/community-info-card'
import { LeaderboardBoard } from '@/components/community/leaderboard-board'
import { PostComposer } from '@/components/feed/post-composer'
import { getCohostConfig } from '@/actions/agent'
import { CategoryPills } from '@/components/feed/category-pills'
import { FeedList } from '@/components/feed/feed-list'
import { SetupChecklist, type SetupStep } from '@/components/community/setup-checklist'
import { TimeAgo } from '@/components/ui/time-ago'
import { parsePageParam } from '@/lib/pagination'

export const metadata: Metadata = {
  title: 'Community',
}

type PageProps = {
  params: Promise<{ communitySlug: string }>
  searchParams: Promise<{ category?: string; page?: string }>
}

export default async function CommunityFeedPage({ params, searchParams }: PageProps) {
  const { communitySlug } = await params
  const { category: categorySlug = null, page: pageParam } = await searchParams
  const requestedPage = parsePageParam(pageParam)

  const community = await getCommunityBySlug(communitySlug)
  if (!community) return null

  const [stats, viewer, categories, feed, leaderboard, nextEvent, memberAvatars, cohost] = await Promise.all([
    getCommunityStats(community.id),
    getViewerProfile(),
    prisma.postCategory.findMany({
      where: { community_id: community.id },
      orderBy: { sort_order: 'asc' },
      select: { id: true, name: true, slug: true, emoji: true, admin_only_posting: true },
    }),
    getFeed({ categorySlug, page: requestedPage }, community.id),
    getLeaderboard('30d', community.id),
    getNextUpcomingEvent(community.id),
    getMemberAvatars(community.id),
    getCohostConfig(community.id),
  ])

  const role = viewer ? await getCommunityAdminRole(community, viewer.id) : null
  const isAdmin = hasRole(role, 'admin')

  // Every step is derived from real data so the card retires itself.
  let setupSteps: SetupStep[] = []
  if (isAdmin) {
    const [postCount, memberCount] = await Promise.all([
      prisma.post.count({ where: { community_id: community.id } }),
      prisma.membership.count({ where: { community_id: community.id, status: 'active' } }),
    ])
    setupSteps = [
      {
        key: 'cover',
        label: 'Add a cover image',
        done: Boolean(community.cover_image_path),
        href: '?settings=general',
        cta: 'Add',
      },
      {
        key: 'description',
        label: 'Describe what your group is about',
        done: Boolean(community.description && community.description.length >= 30),
        href: '?settings=general',
        cta: 'Write',
      },
      {
        key: 'categories',
        label: 'Create categories for your posts',
        done: categories.length > 0,
        href: '?settings=community',
        cta: 'Create',
      },
      {
        key: 'rules',
        label: 'Set your community rules',
        done: Boolean(community.rules),
        href: '?settings=community',
        cta: 'Set',
      },
      {
        key: 'post',
        label: 'Write your first post',
        done: postCount > 0,
        href: `/${communitySlug}/community`,
        cta: 'Post',
      },
      {
        key: 'invite',
        label: 'Invite your first members',
        done: memberCount > 1,
        href: '?settings=invite',
        cta: 'Invite',
      },
    ]
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-8">
      <div className="min-w-0 space-y-4">
        {isAdmin && setupSteps.length > 0 && <SetupChecklist steps={setupSteps} />}

        {viewer && (
          <PostComposer
            author={{ name: viewer.name, avatarUrl: viewer.avatarUrl, level: viewer.level }}
            categories={categories.map((c) => ({
              id: c.id,
              name: c.name,
              emoji: c.emoji,
              adminOnly: c.admin_only_posting,
            }))}
            canPostAdminOnly={isAdmin}
            cohost={cohost}
          />
        )}

        {nextEvent && (
          <Link
            href={`/${communitySlug}/calendar?event=${nextEvent.id}`}
            className="flex min-h-11 items-center gap-2.5 rounded-card border border-border bg-surface px-4 text-sm text-fg-muted transition-colors hover:border-border-strong"
          >
            <CalendarDays size={18} aria-hidden className="shrink-0 text-fg-subtle" />
            <span className="min-w-0 truncate">
              <span className="font-semibold text-fg">{nextEvent.title}</span> is happening{' '}
              <TimeAgo iso={nextEvent.startsAtISO} mode="future" />
            </span>
          </Link>
        )}

        <CategoryPills categories={categories.map((c) => ({ name: c.name, slug: c.slug, emoji: c.emoji }))} />

        <FeedList
          pinned={feed.pinned}
          posts={feed.posts}
          page={feed.page}
          totalPages={feed.totalPages}
          categorySlug={categorySlug}
          viewer={viewer ? { id: viewer.id, canModerate: hasRole(role, 'moderator') } : undefined}
        />
      </div>

      <aside className="hidden lg:block">
        <div className="sticky top-20 space-y-4">
          <CommunityInfoCard
            community={community}
            stats={stats}
            isAdmin={isAdmin}
            memberAvatars={memberAvatars}
          />
          {leaderboard.length > 0 && (
            <LeaderboardBoard title="Leaderboard (30-day)" entries={leaderboard.slice(0, 5)} />
          )}
        </div>
      </aside>
    </div>
  )
}
