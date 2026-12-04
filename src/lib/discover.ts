import 'server-only'

import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { formatNaira } from '@/lib/utils'
import { DISCOVER_CATEGORIES } from '@/lib/discover-categories'
import { CREATORS_NETWORK_SLUG } from '@/lib/creators-network'

export { DISCOVER_CATEGORIES }

export type DiscoverCommunity = {
  id: string
  slug: string
  name: string
  description: string | null
  iconPath: string | null
  coverImagePath: string | null
  category: string | null
  memberCount: number
  priceLabel: string
}

function priceLabel(priceKobo: number): string {
  return priceKobo <= 0 ? 'Free' : `${formatNaira(priceKobo)}/month`
}

export type DiscoverArgs = {
  category?: string | null
  query?: string | null
  viewerId?: string | null
}

/**
 * Publicly listed communities for the Discover directory. Batches member counts
 * with a single groupBy (no N+1). Ordered by member count (trending first).
 * Platform-owned communities are only visible to community owners. The creators'
 * network is never listed: owners reach it from their sidebar, where it appears
 * because they are auto-added as members.
 */
export async function getDiscoverCommunities({
  category,
  query,
  viewerId,
}: DiscoverArgs = {}): Promise<DiscoverCommunity[]> {
  const isOwner = viewerId
    ? (await prisma.community.count({
        where: { owner_id: viewerId, status: { not: 'removed' }, is_platform_owned: false },
      })) > 0
    : false

  const conditions: Prisma.CommunityWhereInput[] = [
    { status: 'active' },
    { slug: { not: CREATORS_NETWORK_SLUG } },
    {
      OR: [
        { discovery_listed: true, is_platform_owned: false },
        ...(isOwner ? [{ is_platform_owned: true }] : []),
      ],
    },
  ]

  if (category && category !== 'Trending') {
    conditions.push({ discovery_category: category })
  }
  if (query && query.trim()) {
    const q = query.trim()
    conditions.push({
      OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { keywords: { contains: q, mode: 'insensitive' } },
      ],
    })
  }

  const communities = await prisma.community.findMany({
    where: { AND: conditions },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      icon_path: true,
      cover_image_path: true,
      discovery_category: true,
      price_kobo: true,
    },
  })

  if (communities.length === 0) return []

  const counts = await prisma.membership.groupBy({
    by: ['community_id'],
    where: { community_id: { in: communities.map((c) => c.id) }, status: 'active' },
    _count: { _all: true },
  })
  const countByCommunity = new Map(counts.map((c) => [c.community_id, c._count._all]))

  return communities
    .map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      description: c.description,
      iconPath: c.icon_path,
      coverImagePath: c.cover_image_path,
      category: c.discovery_category,
      memberCount: countByCommunity.get(c.id) ?? 0,
      priceLabel: priceLabel(c.price_kobo),
    }))
    .sort((a, b) => b.memberCount - a.memberCount)
}
