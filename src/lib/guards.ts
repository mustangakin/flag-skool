import 'server-only'

import type { Community } from '@prisma/client'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getCurrentCommunity, getCommunityAdminRole } from '@/lib/community'

export type MemberContext = {
  userId: string
  community: Community
  isAdmin: boolean
}

export type AdminContext = {
  userId: string
  community: Community
  role: string // owner|admin|moderator
}

type GuardResult<T> = { ok: true; value: T } | { ok: false; error: string }

/**
 * Per-community admin check (multi-tenant): a user is admin of a specific
 * community via a CommunityAdmin row, or by being its owner. This does NOT rely
 * on the global Profile.role — a user can be admin of one community and not
 * another. `communityId` defaults to the current community.
 */
export async function requireCommunityAdmin(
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
  if (!community) return { ok: false, error: 'Community not found.' }

  if (community.owner_id === user.id) {
    return { ok: true, value: { userId: user.id, community, role: 'owner' } }
  }

  const admin = await prisma.communityAdmin.findUnique({
    where: { community_id_user_id: { community_id: community.id, user_id: user.id } },
    select: { role: true },
  })
  if (!admin) return { ok: false, error: 'Admin access required.' }

  return { ok: true, value: { userId: user.id, community, role: admin.role } }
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
  if (!community) return { ok: false, error: 'Community not found.' }

  const [membership, adminRole] = await Promise.all([
    prisma.membership.findUnique({
      where: { community_id_user_id: { community_id: community.id, user_id: user.id } },
      select: { status: true },
    }),
    getCommunityAdminRole(community, user.id),
  ])

  if (membership?.status !== 'active') {
    return { ok: false, error: 'You must be a member to do that.' }
  }

  // Admin status is per-community (owner or a CommunityAdmin row) — never the
  // global Profile.role, which would grant powers across every tenant.
  const isAdmin = adminRole !== null
  return { ok: true, value: { userId: user.id, community, isAdmin } }
}
