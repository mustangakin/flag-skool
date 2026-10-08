'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireMember } from '@/lib/guards'
import { computeLevel } from '@/lib/gamification'

type ToggleLikeResult =
  | { success: true; liked: boolean; likeCount: number }
  | { success: false; error: string }

type Target = { postId: string } | { commentId: string }

/**
 * Toggle a like on a post or comment. In one transaction: flips the like,
 * adjusts the target's like_count, and moves the author's denormalized points
 * (1 per like received, never for self-likes) recomputing their level. Adds a
 * notification when a like is added by someone other than the author.
 */
export async function toggleLike(target: Target): Promise<ToggleLikeResult> {
  const ctx = await requireMember()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { userId, community } = ctx.value

  const isPost = 'postId' in target
  const targetId = isPost ? target.postId : target.commentId

  // Load the target to find its author and confirm it belongs to this community.
  const authorId = isPost
    ? (
        await prisma.post.findUnique({
          where: { id: targetId },
          select: { author_id: true, community_id: true },
        })
      )
    : (
        await prisma.comment.findUnique({
          where: { id: targetId },
          select: { author_id: true, post_id: true, post: { select: { community_id: true } } },
        })
      )

  if (!authorId) return { success: false, error: 'Not found.' }
  const communityId = isPost
    ? (authorId as { community_id: string }).community_id
    : (authorId as { post: { community_id: string } }).post.community_id
  if (communityId !== community.id) return { success: false, error: 'Not found.' }
  const targetAuthorId = (authorId as { author_id: string }).author_id

  const whereUnique = isPost
    ? { user_id_post_id: { user_id: userId, post_id: targetId } }
    : { user_id_comment_id: { user_id: userId, comment_id: targetId } }

  const existing = await prisma.like.findUnique({ where: whereUnique, select: { id: true } })
  const affectsPoints = targetAuthorId !== userId

  const likeCount = await prisma.$transaction(async (tx) => {
    if (existing) {
      await tx.like.delete({ where: { id: existing.id } })
      const updated = isPost
        ? await tx.post.update({
            where: { id: targetId },
            data: { like_count: { decrement: 1 } },
            select: { like_count: true },
          })
        : await tx.comment.update({
            where: { id: targetId },
            data: { like_count: { decrement: 1 } },
            select: { like_count: true },
          })
      if (affectsPoints) {
        const author = await tx.profile.update({
          where: { id: targetAuthorId },
          data: { points: { decrement: 1 } },
          select: { points: true },
        })
        await tx.profile.update({
          where: { id: targetAuthorId },
          data: { level: computeLevel(Math.max(0, author.points)) },
        })
      }
      return updated.like_count
    }

    await tx.like.create({
      data: {
        user_id: userId,
        post_id: isPost ? targetId : null,
        comment_id: isPost ? null : targetId,
      },
    })
    const updated = isPost
      ? await tx.post.update({
          where: { id: targetId },
          data: { like_count: { increment: 1 } },
          select: { like_count: true },
        })
      : await tx.comment.update({
          where: { id: targetId },
          data: { like_count: { increment: 1 } },
          select: { like_count: true },
        })
    if (affectsPoints) {
      const author = await tx.profile.update({
        where: { id: targetAuthorId },
        data: { points: { increment: 1 } },
        select: { points: true },
      })
      await tx.profile.update({
        where: { id: targetAuthorId },
        data: { level: computeLevel(author.points) },
      })
      await tx.notification.create({
        data: {
          user_id: targetAuthorId,
          actor_id: userId,
          kind: 'like',
          community_id: community.id,
          // Comment likes carry their post too, so the bell can open the thread.
          post_id: isPost ? targetId : (authorId as { post_id: string }).post_id,
          comment_id: isPost ? null : targetId,
        },
      })
    }
    return updated.like_count
  })

  revalidatePath('/[communitySlug]/community', 'page')
  return { success: true, liked: !existing, likeCount }
}
