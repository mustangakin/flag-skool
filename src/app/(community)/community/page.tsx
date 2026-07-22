import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { getCommunity, getCommunityStats, getMemberAvatars, getViewerProfile } from '@/lib/community'
import Link from 'next/link'
import { getFeed } from '@/actions/posts'
import { getLeaderboard } from '@/actions/leaderboard'
import { getNextUpcomingEvent } from '@/actions/events'
import { CommunityInfoCard } from '@/components/community/community-info-card'
import { LeaderboardBoard } from '@/components/community/leaderboard-board'
import { PostComposer } from '@/components/feed/post-composer'
import { CategoryPills } from '@/components/feed/category-pills'
import { FeedList } from '@/components/feed/feed-list'
import { TimeAgo } from '@/components/ui/time-ago'

export const metadata: Metadata = {
  title: 'Community — Flag Skool',
}

type PageProps = { searchParams: Promise<{ category?: string }> }

export default async function CommunityFeedPage({ searchParams }: PageProps) {
  const { category: categorySlug = null } = await searchParams

  const community = await getCommunity()
  if (!community) return null

  const [stats, viewer, categories, feed, leaderboard, nextEvent, memberAvatars] = await Promise.all([
    getCommunityStats(community.id),
    getViewerProfile(),
    prisma.postCategory.findMany({
      where: { community_id: community.id },
      orderBy: { sort_order: 'asc' },
      select: { id: true, name: true, slug: true, emoji: true, admin_only_posting: true },
    }),
    getFeed({ categorySlug }),
    getLeaderboard('30d'),
    getNextUpcomingEvent(),
    getMemberAvatars(community.id),
  ])

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="min-w-0 space-y-4">
        {viewer && (
          <PostComposer
            author={{ name: viewer.name, avatarUrl: viewer.avatarUrl, level: viewer.level }}
            categories={categories.map((c) => ({
              id: c.id,
              name: c.name,
              emoji: c.emoji,
              adminOnly: c.admin_only_posting,
            }))}
            canPostAdminOnly={viewer.isAdmin}
          />
        )}

        {nextEvent && (
          <Link
            href="/calendar"
            className="flex items-center justify-center gap-1.5 py-1 text-center text-sm text-fg-muted transition-colors hover:text-fg"
          >
            <span aria-hidden>📅</span>
            <span className="font-semibold text-fg">{nextEvent.title}</span>
            <span>is happening <TimeAgo iso={nextEvent.startsAtISO} mode="future" /></span>
          </Link>
        )}

        <CategoryPills categories={categories.map((c) => ({ name: c.name, slug: c.slug, emoji: c.emoji }))} />

        <FeedList
          pinned={feed.pinned}
          initialPosts={feed.posts}
          initialCursor={feed.nextCursor}
          categorySlug={categorySlug}
        />
      </div>

      <aside className="hidden lg:block">
        <div className="sticky top-20 space-y-4">
          <CommunityInfoCard
            community={community}
            stats={stats}
            isAdmin={viewer?.isAdmin ?? false}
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
