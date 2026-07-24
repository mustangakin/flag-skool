import 'server-only'

import { cache } from 'react'
import { prisma } from '@/lib/prisma'
import { createClient } from '@/lib/supabase/server'
import { computeLevel } from '@/lib/gamification'
import type { Community, Membership } from '@prisma/client'

export type ViewerProfile = {
  id: string
  name: string
  handle: string | null
  avatarUrl: string | null
  level: number
  points: number
  isAdmin: boolean
  timezone: string
}

/** The signed-in member's display profile, or null if not signed in. */
export async function getViewerProfile(): Promise<ViewerProfile | null> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const profile = await prisma.profile.findUnique({
    where: { id: user.id },
    select: { full_name: true, handle: true, avatar_url: true, points: true, role: true, timezone: true },
  })
  if (!profile) return null

  return {
    id: user.id,
    name: profile.full_name ?? 'Member',
    handle: profile.handle,
    avatarUrl: profile.avatar_url,
    level: computeLevel(profile.points),
    points: profile.points,
    isAdmin: profile.role === 'admin' || profile.role === 'creator',
    timezone: profile.timezone,
  }
}

/** Phase 1 is single-community. This is the slug of that community. */
export const PRIMARY_COMMUNITY_SLUG = 'flag-skool'

/**
 * The singleton community for Phase 1. Returns null if not seeded.
 * Wrapped in React cache so repeated calls within one request hit the DB once.
 */
export const getCommunity = cache(async (): Promise<Community | null> => {
  return prisma.community.findUnique({ where: { slug: PRIMARY_COMMUNITY_SLUG } })
})

/**
 * Multi-tenant resolution seam. Today Phase 1 has one community, so this returns
 * it. When multi-tenancy lands, this resolves the community from the route
 * (slug/subdomain) instead — callers should use THIS, never assume a singleton.
 */
export async function getCurrentCommunity(): Promise<Community | null> {
  return getCommunity()
}

/** The caller's admin role on a specific community (owner|admin|moderator), or null. */
export async function getCommunityAdminRole(
  community: Pick<Community, 'id' | 'owner_id'>,
  userId: string,
): Promise<string | null> {
  if (community.owner_id === userId) return 'owner'
  const admin = await prisma.communityAdmin.findUnique({
    where: { community_id_user_id: { community_id: community.id, user_id: userId } },
    select: { role: true },
  })
  return admin?.role ?? null
}

/** The active membership for a user in the primary community, or null. */
export async function getMembership(userId: string): Promise<Membership | null> {
  const community = await getCommunity()
  if (!community) return null
  return prisma.membership.findUnique({
    where: { community_id_user_id: { community_id: community.id, user_id: userId } },
  })
}

export function isActiveMember(membership: Membership | null): boolean {
  return membership?.status === 'active'
}

export type CommunityStats = {
  memberCount: number
  onlineCount: number
  adminCount: number
}

/** A handful of member avatars for the info-card avatar row (most recent joiners). */
export async function getMemberAvatars(
  communityId: string,
  take = 8,
): Promise<{ id: string; name: string; avatarUrl: string | null }[]> {
  const rows = await prisma.membership.findMany({
    where: { community_id: communityId, status: 'active' },
    orderBy: { joined_at: 'desc' },
    take,
    select: { user: { select: { id: true, full_name: true, avatar_url: true } } },
  })
  return rows.map((r) => ({ id: r.user.id, name: r.user.full_name ?? 'Member', avatarUrl: r.user.avatar_url }))
}

/** Aggregate counts shown in the community info card. Online = seen in 5 min. */
export async function getCommunityStats(communityId: string): Promise<CommunityStats> {
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000)

  const [memberCount, onlineCount, adminCount] = await Promise.all([
    prisma.membership.count({ where: { community_id: communityId, status: 'active' } }),
    prisma.membership.count({
      where: {
        community_id: communityId,
        status: 'active',
        user: { online_visible: true, last_seen_at: { gte: fiveMinutesAgo } },
      },
    }),
    prisma.membership.count({
      where: {
        community_id: communityId,
        status: 'active',
        user: { role: { in: ['creator', 'admin'] } },
      },
    }),
  ])

  return { memberCount, onlineCount, adminCount }
}
