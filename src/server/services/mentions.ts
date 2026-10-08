import 'server-only'

import type { Prisma } from '@prisma/client'
import { memberHandlesToNotify } from '@/lib/mentions'

type Tx = Prisma.TransactionClient

/**
 * Create `mention` notifications for the active members tagged in `text`.
 * Skips the actor and anyone in `alreadyNotified` (e.g. the post author who
 * already gets a "commented on your post" notification). Runs inside the
 * caller's transaction so the content and its notifications commit together.
 */
export async function notifyMentions(
  tx: Tx,
  a: {
    text: string
    communityId: string
    actorId: string
    postId: string
    commentId?: string | null
    alreadyNotified?: string[]
  },
): Promise<string[]> {
  const handles = memberHandlesToNotify(a.text)
  if (handles.length === 0) return []

  const members = await tx.membership.findMany({
    where: {
      community_id: a.communityId,
      status: 'active',
      user: { handle: { in: handles }, archived_at: null },
    },
    select: { user_id: true },
  })

  const skip = new Set([a.actorId, ...(a.alreadyNotified ?? [])])
  const recipients = members.map((m) => m.user_id).filter((id) => !skip.has(id))
  if (recipients.length === 0) return []

  await tx.notification.createMany({
    data: recipients.map((userId) => ({
      user_id: userId,
      actor_id: a.actorId,
      kind: 'mention',
      community_id: a.communityId,
      post_id: a.postId,
      comment_id: a.commentId ?? null,
    })),
  })
  return recipients
}
