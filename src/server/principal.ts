import 'server-only'

import type { Community } from '@prisma/client'
import { isCommunityRemoved } from '@/lib/community-status'
import { prisma } from '@/lib/prisma'
import { getCommunityAdminRole } from '@/lib/community'
import { hasRole, type CommunityRole } from '@/lib/community-roles'

/**
 * Who is acting, in which community, and through which front door. Every
 * domain service takes a Principal instead of reading the session cookie or the
 * request headers, so the same code runs for a browser request, a background
 * agent run, and an MCP call (which has a bearer token but no cookie).
 */
export type Surface = 'web' | 'agent' | 'mcp'

export type Principal = {
  userId: string
  community: Community
  /** Staff role in this community; null for plain members. */
  role: CommunityRole | null
  /** Active membership. The owner counts as a member even without a row. */
  isMember: boolean
  /** Admin or owner. */
  isAdmin: boolean
  /** Moderator and up. */
  canModerate: boolean
  surface: Surface
}

export type PrincipalResult = { ok: true; value: Principal } | { ok: false; error: string }

export type AccessFacts = {
  role: CommunityRole | null
  membershipStatus: string | null
}

/**
 * Pure access rules shared by every front door. Staff powers lapse with the
 * membership; the owner keeps control regardless.
 */
export function evaluateAccess(facts: AccessFacts): Pick<Principal, 'role' | 'isMember' | 'isAdmin' | 'canModerate'> {
  const isOwner = facts.role === 'owner'
  const isMember = isOwner || facts.membershipStatus === 'active'
  const role = isMember ? facts.role : null
  return {
    role,
    isMember,
    isAdmin: hasRole(role, 'admin'),
    canModerate: hasRole(role, 'moderator'),
  }
}

/** Resolve a principal for a known user and community. Never reads cookies or headers. */
export async function resolvePrincipal(
  userId: string,
  communityOrId: Community | string,
  surface: Surface,
): Promise<PrincipalResult> {
  const community =
    typeof communityOrId === 'string'
      ? await prisma.community.findUnique({ where: { id: communityOrId } })
      : communityOrId
  if (!community || isCommunityRemoved(community)) return { ok: false, error: 'Community not found.' }

  const [membership, role] = await Promise.all([
    prisma.membership.findUnique({
      where: { community_id_user_id: { community_id: community.id, user_id: userId } },
      select: { status: true },
    }),
    getCommunityAdminRole(community, userId),
  ])

  const access = evaluateAccess({ role, membershipStatus: membership?.status ?? null })
  return { ok: true, value: { userId, community, surface, ...access } }
}

/** A principal that must be an active member (or the owner). */
export async function resolveMemberPrincipal(
  userId: string,
  communityOrId: Community | string,
  surface: Surface,
): Promise<PrincipalResult> {
  const result = await resolvePrincipal(userId, communityOrId, surface)
  if (!result.ok) return result
  if (!result.value.isMember) return { ok: false, error: 'You must be a member to do that.' }
  return result
}
