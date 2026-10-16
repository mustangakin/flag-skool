'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireCommunityAdmin, requireCommunityOwner } from '@/lib/guards'
import { canAssignRole, type CommunityRole } from '@/lib/community-roles'
import { memberSearchSchema, setMemberRoleSchema, transferOwnershipSchema } from '@/lib/validations/roles'
import type { SetMemberRoleInput, TransferOwnershipInput } from '@/lib/validations/roles'
import { syncCreatorsNetworkMembership } from '@/lib/creators-network-sync'

type Result = { success: true } | { success: false; error: string }

export type TeamMember = {
  id: string
  name: string
  handle: string | null
  avatarUrl: string | null
  role: CommunityRole
}

export type RoleCandidate = {
  id: string
  name: string
  handle: string | null
  avatarUrl: string | null
  role: CommunityRole | null
}

const ROLE_ORDER: Record<CommunityRole, number> = { owner: 0, admin: 1, moderator: 2 }
const SEARCH_LIMIT = 8

function revalidateRoleViews() {
  revalidatePath('/[communitySlug]/members', 'page')
  revalidatePath('/[communitySlug]/community', 'page')
  revalidatePath('/[communitySlug]/community/post/[postId]', 'page')
  revalidatePath('/[communitySlug]', 'layout')
}

/**
 * Community owners belong to the private creators' network, so an ownership
 * transfer can add or remove someone. Best effort — never fails the transfer.
 */
async function syncNetwork(userIds: string[]): Promise<void> {
  for (const userId of userIds) {
    try {
      await syncCreatorsNetworkMembership(prisma, userId)
    } catch (err) {
      console.error('[roles] creators network sync failed', userId, err)
    }
  }
}

async function hasActiveMembership(communityId: string, userId: string): Promise<boolean> {
  const membership = await prisma.membership.findUnique({
    where: { community_id_user_id: { community_id: communityId, user_id: userId } },
    select: { status: true },
  })
  return membership?.status === 'active'
}

/**
 * Give a member a staff role (admin/moderator) or take it away ('member').
 * Admins and the owner may appoint; only the owner may demote or remove an admin.
 */
export async function setMemberRole(input: SetMemberRoleInput): Promise<Result> {
  const parsed = setMemberRoleSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid role.' }
  const { userId: targetId, role: nextRole } = parsed.data

  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { userId: actorId, role: actorRole, community } = ctx.value

  if (nextRole !== 'member' && !(await hasActiveMembership(community.id, targetId))) {
    return { success: false, error: 'Only active members can be given a role.' }
  }

  // Read the target's role and write the change atomically, so two staff
  // editing the same person can't overwrite a check the other relied on.
  try {
    const outcome = await prisma.$transaction(
      async (tx) => {
        const row = await tx.communityAdmin.findUnique({
          where: { community_id_user_id: { community_id: community.id, user_id: targetId } },
          select: { role: true },
        })
        const targetRole: CommunityRole | null = targetId === community.owner_id ? 'owner' : (row?.role ?? null)
        const check = canAssignRole({ actorId, actorRole, targetId, targetRole, nextRole })
        if (!check.ok) return check

        if (nextRole === 'member') {
          await tx.communityAdmin.deleteMany({ where: { community_id: community.id, user_id: targetId } })
        } else {
          await tx.communityAdmin.upsert({
            where: { community_id_user_id: { community_id: community.id, user_id: targetId } },
            update: { role: nextRole },
            create: { community_id: community.id, user_id: targetId, role: nextRole },
          })
        }
        return { ok: true as const }
      },
      { isolationLevel: 'Serializable' },
    )
    if (!outcome.ok) return { success: false, error: outcome.error }
  } catch (err) {
    console.error('[setMemberRole] could not update role', err)
    return { success: false, error: 'Could not update the role. Try again.' }
  }

  revalidateRoleViews()
  return { success: true }
}

/**
 * Hand the community to another active member. The new owner gets the owner
 * row and `owner_id`; the previous owner stays on as an admin.
 */
export async function transferOwnership(input: TransferOwnershipInput): Promise<Result> {
  const parsed = transferOwnershipSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid request.' }
  const { userId: targetId, confirmName } = parsed.data

  const ctx = await requireCommunityOwner()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { userId: ownerId, community } = ctx.value

  if (targetId === ownerId) return { success: false, error: 'You already own this community.' }
  if (confirmName !== community.name.trim()) {
    return { success: false, error: 'The name you typed doesn’t match the community name.' }
  }
  if (!(await hasActiveMembership(community.id, targetId))) {
    return { success: false, error: 'Ownership can only go to an active member.' }
  }

  try {
    await prisma.$transaction([
      prisma.community.update({ where: { id: community.id }, data: { owner_id: targetId } }),
      prisma.communityAdmin.upsert({
        where: { community_id_user_id: { community_id: community.id, user_id: ownerId } },
        update: { role: 'admin' },
        create: { community_id: community.id, user_id: ownerId, role: 'admin' },
      }),
      prisma.communityAdmin.upsert({
        where: { community_id_user_id: { community_id: community.id, user_id: targetId } },
        update: { role: 'owner' },
        create: { community_id: community.id, user_id: targetId, role: 'owner' },
      }),
    ])
  } catch (err) {
    console.error('[transferOwnership] could not transfer', err)
    return { success: false, error: 'Could not transfer ownership. Try again.' }
  }

  await syncNetwork([targetId, ownerId])
  revalidateRoleViews()
  return { success: true }
}

/** The community's staff: owner, admins and moderators. Admin-guarded. */
export async function listTeam(): Promise<{ success: true; value: TeamMember[] } | { success: false; error: string }> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { community } = ctx.value

  const rows = await prisma.communityAdmin.findMany({
    where: { community_id: community.id },
    select: { role: true, user: { select: { id: true, full_name: true, handle: true, avatar_url: true } } },
  })

  const team = rows
    .map((r) => ({
      id: r.user.id,
      name: r.user.full_name ?? 'Member',
      handle: r.user.handle,
      avatarUrl: r.user.avatar_url,
      // owner_id is the source of truth for ownership.
      role: (r.user.id === community.owner_id ? 'owner' : r.role === 'owner' ? 'admin' : r.role) as CommunityRole,
    }))
    .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.name.localeCompare(b.name))

  return { success: true, value: team }
}

/** Active members matching a name/handle, for the "add to team" picker. Admin-guarded. */
export async function searchRoleCandidates(
  query: string,
): Promise<{ success: true; value: RoleCandidate[] } | { success: false; error: string }> {
  const parsed = memberSearchSchema.safeParse({ query })
  if (!parsed.success) return { success: false, error: 'Search is too long.' }
  const q = parsed.data.query.replace(/^@/, '')

  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { community } = ctx.value

  const rows = await prisma.membership.findMany({
    where: {
      community_id: community.id,
      status: 'active',
      ...(q && {
        user: {
          OR: [
            { full_name: { contains: q, mode: 'insensitive' } },
            { handle: { contains: q, mode: 'insensitive' } },
          ],
        },
      }),
    },
    orderBy: { joined_at: 'desc' },
    take: SEARCH_LIMIT,
    select: {
      user: {
        select: {
          id: true,
          full_name: true,
          handle: true,
          avatar_url: true,
          community_admin_of: { where: { community_id: community.id }, select: { role: true } },
        },
      },
    },
  })

  return {
    success: true,
    value: rows.map(({ user }) => ({
      id: user.id,
      name: user.full_name ?? 'Member',
      handle: user.handle,
      avatarUrl: user.avatar_url,
      role: user.id === community.owner_id ? 'owner' : (user.community_admin_of[0]?.role ?? null),
    })),
  }
}
