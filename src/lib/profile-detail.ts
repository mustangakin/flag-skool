import { prisma } from '@/lib/prisma'
import { excerpt } from '@/lib/utils'

/** A community shown on someone's profile, flagged when the viewer is in it too. */
export type ProfileCommunity = {
  id: string
  slug: string
  name: string
  iconPath: string | null
  memberCount: number
  inCommon: boolean
}

/** One of the member's recent posts, for the profile activity list. */
export type ProfilePost = {
  id: string
  title: string | null
  excerpt: string
  createdAt: string
  communitySlug: string
  communityName: string
  commentCount: number
  likeCount: number
}

export type ProfileDetail = {
  communities: ProfileCommunity[]
  inCommonCount: number
  recentPosts: ProfilePost[]
  postCount: number
  commentCount: number
}

type MembershipRow = {
  community: {
    id: string
    slug: string
    name: string
    icon_path: string | null
    is_private: boolean
    _count: { memberships: number }
  }
}

const RECENT_POST_LIMIT = 5

/**
 * Which of someone's communities a viewer is allowed to see, shared ones first.
 *
 * Private groups are only listed when the viewer is in them as well — otherwise a
 * profile page would disclose who belongs to a private community. Your own
 * profile shows all of yours.
 */
export function selectVisibleCommunities(
  rows: readonly MembershipRow[],
  viewerCommunityIds: readonly string[],
  isSelf: boolean,
): ProfileCommunity[] {
  const viewerSet = new Set(viewerCommunityIds)

  return rows
    .filter(({ community }) => isSelf || !community.is_private || viewerSet.has(community.id))
    .map(({ community }) => ({
      id: community.id,
      slug: community.slug,
      name: community.name,
      iconPath: community.icon_path,
      memberCount: community._count.memberships,
      inCommon: !isSelf && viewerSet.has(community.id),
    }))
    .sort(
      (a, b) =>
        Number(b.inCommon) - Number(a.inCommon) ||
        b.memberCount - a.memberCount ||
        a.name.localeCompare(b.name),
    )
}

/**
 * The extra detail behind a profile: the groups the viewer may see (shared ones
 * first), recent posts from those groups only, and contribution counts.
 */
export async function getProfileDetail(profileId: string, viewerId: string): Promise<ProfileDetail> {
  const isSelf = profileId === viewerId

  const [rows, viewerMemberships, postCount, commentCount] = await Promise.all([
    prisma.membership.findMany({
      where: { user_id: profileId, status: 'active' },
      select: {
        community: {
          select: {
            id: true,
            slug: true,
            name: true,
            icon_path: true,
            is_private: true,
            _count: { select: { memberships: true } },
          },
        },
      },
    }),
    isSelf
      ? Promise.resolve([])
      : prisma.membership.findMany({
          where: { user_id: viewerId, status: 'active' },
          select: { community_id: true },
        }),
    prisma.post.count({ where: { author_id: profileId } }),
    prisma.comment.count({ where: { author_id: profileId } }),
  ])

  const communities = selectVisibleCommunities(
    rows,
    viewerMemberships.map((m) => m.community_id),
    isSelf,
  )

  // Posts are scoped to the same visible set, so the activity list can't leak a
  // private community's content either.
  const visibleIds = communities.map((c) => c.id)
  const posts = visibleIds.length
    ? await prisma.post.findMany({
        where: { author_id: profileId, community_id: { in: visibleIds } },
        orderBy: { created_at: 'desc' },
        take: RECENT_POST_LIMIT,
        select: {
          id: true,
          title: true,
          body: true,
          created_at: true,
          like_count: true,
          comment_count: true,
          community: { select: { slug: true, name: true } },
        },
      })
    : []

  return {
    communities,
    inCommonCount: communities.filter((c) => c.inCommon).length,
    recentPosts: posts.map((p) => ({
      id: p.id,
      title: p.title,
      excerpt: excerpt(p.body),
      createdAt: p.created_at.toISOString(),
      communitySlug: p.community.slug,
      communityName: p.community.name,
      commentCount: p.comment_count,
      likeCount: p.like_count,
    })),
    postCount,
    commentCount,
  }
}
