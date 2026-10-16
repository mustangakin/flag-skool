import 'server-only'

import type { Community } from '@prisma/client'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getCurrentCommunity, getCommunityAdminRole } from '@/lib/community'
import { hasRole, type CommunityRole } from '@/lib/community-roles'
import { isCommunityRemoved } from '@/lib/community-status'

export type MemberContext = {
  userId: string
  community: Community
  /** The caller's staff role in this community; null for plain members. */
  role: CommunityRole | null
  /** Admin or owner: settings, classroom, events, posting in admin-only categories. */
  isAdmin: boolean
  /** Moderator and up: delete/pin others' posts and comments. */
  canModerate: boolean
}

export type AdminContext = {
  userId: string
  community: Community
  role: CommunityRole
}

type GuardResult<T> = { ok: true; value: T } | { ok: false; error: string }

const ROLE_REQUIRED_ERROR: Record<CommunityRole, string> = {
  owner: 'Only the community owner can do that.',
  admin: 'Admin access required.',
  moderator: 'Moderator access required.',
}

/**
 * Per-community role check (multi-tenant): a user's role comes from their
 * CommunityAdmin row, or ownership. This does NOT rely on the global
 * Profile.role — a user can be admin of one community and not another.
 * `communityId` defaults to the current community.
 */
export async function requireCommunityRole(
  min: CommunityRole,
  communityId?: string,
): Promise<GuardResult<AdminContext>> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'You must be signed in.' }

  const community = communityId
    ? await prisma.community.findUnique({ where: { id: communityId } })
    : await getCurrentCommunity()
  // Soft-deleted (removed) communities behave as if they don't exist.
  if (!community || isCommunityRemoved(community)) return { ok: false, error: 'Community not found.' }

  const [role, membership] = await Promise.all([
    getCommunityAdminRole(community, user.id),
    prisma.membership.findUnique({
      where: { community_id_user_id: { community_id: community.id, user_id: user.id } },
      select: { status: true },
    }),
  ])
  // Staff powers lapse with membership; the owner keeps control regardless.
  const isActiveStaff = role === 'owner' || membership?.status === 'active'
  if (!role || !isActiveStaff || !hasRole(role, min)) return { ok: false, error: ROLE_REQUIRED_ERROR[min] }

  return { ok: true, value: { userId: user.id, community, role } }
}

/** Admin or owner of the community (moderators are not admins). */
export function requireCommunityAdmin(communityId?: string): Promise<GuardResult<AdminContext>> {
  return requireCommunityRole('admin', communityId)
}

/** Owner only: money (payouts, pricing, billing, affiliates) and ownership. */
export function requireCommunityOwner(communityId?: string): Promise<GuardResult<AdminContext>> {
  return requireCommunityRole('owner', communityId)
}

export type PlatformAdminContext = { userId: string; name: string }

/**
 * Flag School staff gate for the /platform console and every platform action.
 * Uses the dedicated `is_platform_admin` flag — never `Profile.role`, which
 * creators also carry.
 */
export async function requirePlatformAdmin(): Promise<GuardResult<PlatformAdminContext>> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'You must be signed in.' }

  const profile = await prisma.profile.findUnique({
    where: { id: user.id },
    select: { is_platform_admin: true, full_name: true },
  })
  if (!profile?.is_platform_admin) return { ok: false, error: 'Platform admin access required.' }

  return { ok: true, value: { userId: user.id, name: profile.full_name ?? 'Admin' } }
}

/**
 * Server-action gate: ensures the caller is signed in AND an active member of
 * the community. This is the primary authorization check for all community
 * mutations (RLS is defense-in-depth; Prisma connects with a role that bypasses
 * it). `communityId` pins the tenant explicitly — render-time reads pass the
 * page's resolved community id; client-invoked mutations omit it and fall back
 * to `getCurrentCommunity()` (which resolves from the request).
 */
export async function requireMember(communityId?: string): Promise<GuardResult<MemberContext>> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'You must be signed in.' }

  const community = communityId
    ? await prisma.community.findUnique({ where: { id: communityId } })
    : await getCurrentCommunity()
  // Soft-deleted (removed) communities behave as if they don't exist.
  if (!community || isCommunityRemoved(community)) return { ok: false, error: 'Community not found.' }

  const [membership, role] = await Promise.all([
    prisma.membership.findUnique({
      where: { community_id_user_id: { community_id: community.id, user_id: user.id } },
      select: { status: true },
    }),
    getCommunityAdminRole(community, user.id),
  ])

  if (membership?.status !== 'active') {
    return { ok: false, error: 'You must be a member to do that.' }
  }

  // Roles are per-community (owner or a CommunityAdmin row) — never the
  // global Profile.role, which would grant powers across every tenant.
  return {
    ok: true,
    value: {
      userId: user.id,
      community,
      role,
      isAdmin: hasRole(role, 'admin'),
      canModerate: hasRole(role, 'moderator'),
    },
  }
}
