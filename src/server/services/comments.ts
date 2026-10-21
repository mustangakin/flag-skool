import 'server-only'

import { prisma } from '@/lib/prisma'
import { createCommentSchema } from '@/lib/validations/post'
import type { Principal } from '@/server/principal'
import { notifyMentions } from '@/server/services/mentions'
import { emitContentCreated, type ContentOptions } from '@/server/services/content-events'
import type { ServiceResult } from '@/server/services/posts'

/**
 * Add a comment (or a reply) as `principal`. One transaction inserts the
 * comment, bumps the post's comment_count and last_activity_at (so it rises in
 * the feed), notifies the post author and anyone mentioned. Then the content
 * event fires.
 */
export async function createComment(
  principal: Principal,
  input: { postId: string; parentId?: string | null; body: string },
  options: ContentOptions = {},
): Promise<ServiceResult<{ commentId: string }>> {
  const parsed = createCommentSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid comment.' }
  }
  if (!principal.isMember) return { ok: false, error: 'You must be a member to do that.' }
  const { userId, community } = principal

  const post = await prisma.post.findUnique({
    where: { id: parsed.data.postId },
    select: { id: true, author_id: true, community_id: true },
  })
  if (!post || post.community_id !== community.id) return { ok: false, error: 'Post not found.' }

  let parentAuthorId: string | null = null
  if (parsed.data.parentId) {
    const parent = await prisma.comment.findUnique({
      where: { id: parsed.data.parentId },
      select: { post_id: true, author_id: true },
    })
    if (!parent || parent.post_id !== post.id) return { ok: false, error: 'Parent comment not found.' }
    parentAuthorId = parent.author_id
  }

  const comment = await prisma.$transaction(async (tx) => {
    const created = await tx.comment.create({
      data: {
        post_id: post.id,
        author_id: userId,
        parent_id: parsed.data.parentId ?? null,
        body: parsed.data.body,
      },
      select: { id: true },
    })
    await tx.post.update({
      where: { id: post.id },
      data: { comment_count: { increment: 1 }, last_activity_at: new Date() },
    })
    const recipients = new Map<string, 'reply' | 'comment'>()
    if (parentAuthorId && parentAuthorId !== userId) recipients.set(parentAuthorId, 'reply')
    if (post.author_id !== userId && !recipients.has(post.author_id)) recipients.set(post.author_id, 'comment')
    for (const [recipientId, kind] of recipients) {
      await tx.notification.create({
        data: {
          user_id: recipientId,
          actor_id: userId,
          kind,
          community_id: community.id,
          post_id: post.id,
          comment_id: created.id,
        },
      })
    }
    const alreadyNotified = Array.from(recipients.keys())
    await notifyMentions(tx, {
      text: parsed.data.body,
      communityId: community.id,
      actorId: userId,
      postId: post.id,
      commentId: created.id,
      alreadyNotified,
    })
    return created
  })

  await emitContentCreated({
    kind: 'comment',
    principal,
    postId: post.id,
    commentId: comment.id,
    text: parsed.data.body,
    options,
  })
  return { ok: true, commentId: comment.id }
}
