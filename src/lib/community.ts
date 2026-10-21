import 'server-only'

import { cache } from 'react'
import { headers } from 'next/headers'
import { prisma } from '@/lib/prisma'
import { createClient } from '@/lib/supabase/server'
import { computeLevel } from '@/lib/gamification'
import { isCommunitySlugSegment } from '@/lib/community-slugs'
import type { Community, Membership } from '@prisma/client'
import type { CommunityRole } from '@/lib/community-roles'

/** Request header the middleware sets to the resolved community slug (if any). */
export const COMMUNITY_SLUG_HEADER = 'x-community-slug'

export type ViewerProfile = {
  id: string
  name: string
  handle: string | null
  avatarUrl: string | null
  level: number
  points: number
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
    select: { full_name: true, handle: true, avatar_url: true, points: true, timezone: true },
  })
  if (!profile) return null

  return {
    id: user.id,
    name: profile.full_name ?? 'Member',
    handle: profile.handle,
    avatarUrl: profile.avatar_url,
    level: computeLevel(profile.points),
    points: profile.points,
    timezone: profile.timezone,
  }
}

/**
 * The original single-tenant community. Still the fallback when no slug is in
 * context, but its slug can be renamed away (it was), so callers must handle null.
 * Account pages (profile, settings) use getNavCommunity instead.
 */
export const PRIMARY_COMMUNITY_SLUG = 'flag-skool'

/**
 * Look up a community by its URL slug. Cached per request. Soft-deleted
 * (`removed`) communities resolve to null, so every page and action that goes
 * through here 404s / refuses for them without a separate check.
 */
export const getCommunityBySlug = cache(async (slug: string): Promise<Community | null> => {
  const community = await prisma.community.findUnique({ where: { slug } })
  return community && community.status !== 'removed' ? community : null
})

/**
 * The primary community (fallback for routes with no community in context, e.g.
 * account settings). Cached per request.
 */
export const getCommunity = cache(async (): Promise<Community | null> => {
  return getCommunityBySlug(PRIMARY_COMMUNITY_SLUG)
})

/**
 * Multi-tenant resolution seam. Resolves the "current" community from the
 * request: the middleware parses the first URL segment and, when it's a real
 * community slug, sets `x-community-slug`. Server Components AND Server Actions
 * both run in that request context, so this returns the right tenant for both.
 * Falls back to the primary community when no slug is in context.
 */
export async function getCurrentCommunity(): Promise<Community | null> {
  const h = await headers()

  // 1) Middleware-set header (page/layout renders under a community route).
  const headerSlug = h.get(COMMUNITY_SLUG_HEADER)
  if (headerSlug) return getCommunityBySlug(headerSlug)

  // 2) Server Actions don't reliably receive the header, but their request's
  // Referer is the community page they were invoked from — parse the slug from it.
  const refererSlug = communitySlugFromReferer(h.get('referer'))
  if (refererSlug) {
    const community = await getCommunityBySlug(refererSlug)
    if (community) return community
  }

  // 3) Fallback: the primary community (settings/account routes with no tenant).
  return getCommunity()
}

/** Extract a community slug from a Referer URL, or null if it isn't a community path. */
function communitySlugFromReferer(referer: string | null): string | null {
  if (!referer) return null
  try {
    const firstSegment = new URL(referer).pathname.split('/')[1] ?? ''
    return isCommunitySlugSegment(firstSegment) ? firstSegment : null
  } catch {
    return null
  }
}

/** The user's staff role on a specific community (owner|admin|moderator), or null for members. */
export async function getCommunityAdminRole(
  community: Pick<Community, 'id' | 'owner_id'>,
  userId: string,
): Promise<CommunityRole | null> {
  if (community.owner_id === userId) return 'owner'
  const admin = await prisma.communityAdmin.findUnique({
    where: { community_id_user_id: { community_id: community.id, user_id: userId } },
    select: { role: true },
  })
  return admin?.role ?? null
}

export type SwitcherCommunity = {
  id: string
  slug: string
  name: string
  iconPath: string | null
}

/**
 * The communities relevant to the switcher: those the user is an active member
 * of (dropdown list) and those they own/created (left rail). One query each.
 */
export async function getUserCommunities(
  userId: string,
): Promise<{ memberOf: SwitcherCommunity[]; owned: SwitcherCommunity[] }> {
  const [memberships, owned] = await Promise.all([
    prisma.membership.findMany({
      where: { user_id: userId, status: 'active', community: { status: { not: 'removed' } } },
      orderBy: { community: { name: 'asc' } },
      select: {
        community: { select: { id: true, slug: true, name: true, icon_path: true } },
      },
    }),
    prisma.community.findMany({
      where: { owner_id: userId, status: { not: 'removed' } },
      orderBy: { created_at: 'asc' },
      select: { id: true, slug: true, name: true, icon_path: true },
    }),
  ])

  const toSwitcher = (c: { id: string; slug: string; name: string; icon_path: string | null }) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    iconPath: c.icon_path,
  })

  return {
    memberOf: memberships.map((m) => toSwitcher(m.community)),
    owned: owned.map(toSwitcher),
  }
}

/**
 * All communities a user belongs to for "Your communities" surfaces: owned
 * first (their created ones lead), then joined, deduped by id. A created but
 * unlisted community shows here even though it never appears in Discover.
 */
export function mergeUserCommunities(groups: {
  memberOf: SwitcherCommunity[]
  owned: SwitcherCommunity[]
}): SwitcherCommunity[] {
  const byId = new Map<string, SwitcherCommunity>()
  for (const c of [...groups.owned, ...groups.memberOf]) {
    if (!byId.has(c.id)) byId.set(c.id, c)
  }
  return Array.from(byId.values())
}

/**
 * Which community's top nav to show on account pages (profile, settings). These
 * pages belong to the person, not a community, so they never require one: the
 * community they came from (Referer) when they belong to it, else their first
 * owned or joined community, else null (render a plain site header).
 */
export async function getNavCommunity(
  userId: string,
  groups: { memberOf: SwitcherCommunity[]; owned: SwitcherCommunity[] },
): Promise<Community | null> {
  const refererSlug = communitySlugFromReferer((await headers()).get('referer'))
  if (refererSlug) {
    const community = await getCommunityBySlug(refererSlug)
    if (community && (community.owner_id === userId || (await isMemberOf(community.id, userId)))) {
      return community
    }
  }

  const first = mergeUserCommunities(groups)[0]
  return first ? getCommunityBySlug(first.slug) : null
}

async function isMemberOf(communityId: string, userId: string): Promise<boolean> {
  const membership = await prisma.membership.findUnique({
    where: { community_id_user_id: { community_id: communityId, user_id: userId } },
  })
  return isActiveMember(membership)
}

/** The user's membership in the CURRENT community (resolved from the request), or null. */
export async function getMembership(userId: string): Promise<Membership | null> {
  const community = await getCurrentCommunity()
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
    prisma.communityAdmin.count({ where: { community_id: communityId, role: { in: ['owner', 'admin'] } } }),
  ])

  return { memberCount, onlineCount, adminCount }
}
