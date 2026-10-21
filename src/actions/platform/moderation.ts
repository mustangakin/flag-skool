'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requirePlatformAdmin } from '@/lib/guards'
import { isModeratable } from '@/lib/community-status'
import { disableSubscription, isPaystackConfigured } from '@/lib/paystack'
import { communityNetworkUserIds, syncCreatorsNetworkMembership } from '@/lib/creators-network-sync'
import { moderationSchema, type ModerationInput } from '@/lib/validations/platform'

type Result = { success: true } | { success: false; error: string }

type Action = 'flag' | 'unflag' | 'remove' | 'restore'

/** Allowed status transitions per action. */
const FROM: Record<Action, string[]> = {
  flag: ['active'],
  unflag: ['flagged'],
  remove: ['active', 'flagged'],
  restore: ['removed'],
}

async function moderate(action: Action, input: ModerationInput): Promise<Result> {
  const ctx = await requirePlatformAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }

  const parsed = moderationSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' }
  const { communityId, reason } = parsed.data

  const community = await prisma.community.findUnique({ where: { id: communityId } })
  if (!community) return { success: false, error: 'Community not found.' }
  if (!isModeratable(community)) {
    return { success: false, error: "Flag Skool's own communities can't be moderated here." }
  }
  if (!FROM[action].includes(community.status)) {
    return { success: false, error: `Can't ${action} a community that is ${community.status}.` }
  }

  const now = new Date()
  const data =
    action === 'flag'
      ? { status: 'flagged', flag_reason: reason, flagged_at: now }
      : action === 'unflag'
        ? { status: 'active', flag_reason: null, flagged_at: null }
        : action === 'remove'
          ? { status: 'removed', removed_at: now, subscription_status: 'canceled' }
          : // restore → back to active; the owner re-subscribes from Billing.
            { status: 'active', removed_at: null, flag_reason: null, flagged_at: null }

  await prisma.$transaction([
    prisma.community.update({ where: { id: communityId }, data }),
    prisma.platformAuditLog.create({
      data: {
        actor_id: ctx.value.userId,
        community_id: communityId,
        action,
        reason,
        metadata: { previousStatus: community.status },
      },
    }),
  ])

  // A removed community must stop billing its owner. Best effort: the status
  // change above already stands even if Paystack is unreachable.
  if (action === 'remove' && community.subscription_ref && community.subscription_token && isPaystackConfigured()) {
    try {
      await disableSubscription({ code: community.subscription_ref, token: community.subscription_token })
    } catch (err) {
      console.error('[platform/remove] could not disable subscription', err instanceof Error ? err.message : err)
    }
  }

  // Removing/restoring changes who qualifies for the creators' network.
  if (action === 'remove' || action === 'restore') {
    const userIds = await communityNetworkUserIds(prisma, communityId)
    for (const userId of userIds) {
      try {
        await syncCreatorsNetworkMembership(prisma, userId)
      } catch (err) {
        console.error('[platform/moderate] network sync failed', err instanceof Error ? err.message : err)
      }
    }
  }

  revalidatePath('/platform', 'layout')
  revalidatePath('/discover')
  return { success: true }
}

/** Put a community under review: hidden from Discover, no joins/payments, payouts frozen. */
export async function flagCommunity(input: ModerationInput): Promise<Result> {
  return moderate('flag', input)
}

/** Clear a flag after review. */
export async function unflagCommunity(input: ModerationInput): Promise<Result> {
  return moderate('unflag', input)
}

/** Soft-delete: the community 404s for everyone, data and payments are retained. */
export async function removeCommunity(input: ModerationInput): Promise<Result> {
  return moderate('remove', input)
}

/** Undo a soft-delete. */
export async function restoreCommunity(input: ModerationInput): Promise<Result> {
  return moderate('restore', input)
}
