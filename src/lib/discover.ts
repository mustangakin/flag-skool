import 'server-only'

import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { formatNaira } from '@/lib/utils'
import { DISCOVER_CATEGORIES } from '@/lib/discover-categories'
import { isDiscoveryQualified } from '@/lib/discovery-checklist'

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

type DiscoverArgs = { category?: string | null; query?: string | null }

/**
 * Publicly listed communities that pass the Discover checklist. Batches member counts
 * with a single groupBy (no N+1). Ordered by member count (trending first).
 */
export async function getDiscoverCommunities({
  category,
  query,
}: DiscoverArgs = {}): Promise<DiscoverCommunity[]> {
  const where: Prisma.CommunityWhereInput = { discovery_listed: true }

  if (category && category !== 'Trending') {
    where.discovery_category = category
  }
  if (query && query.trim()) {
    const q = query.trim()
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
      { keywords: { contains: q, mode: 'insensitive' } },
    ]
  }

  const listed = await prisma.community.findMany({
    where,
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      icon_path: true,
      cover_image_path: true,
      discovery_category: true,
      keywords: true,
      price_kobo: true,
    },
  })

  // The listing toggle is opt-in; a community also has to still pass the checklist.
  const communities = listed.filter((c) =>
    isDiscoveryQualified({
      iconPath: c.icon_path,
      coverImagePath: c.cover_image_path,
      description: c.description,
      discoveryCategory: c.discovery_category,
      keywords: c.keywords,
    }),
  )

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
