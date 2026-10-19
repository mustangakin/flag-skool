'use server'

import { requestIndex } from '@/server/agent/jobs'
import { principalFromSession } from '@/lib/guards'
import { createComment as createCommentService } from '@/server/services/comments'
import type { ContentOptions } from '@/server/services/content-events'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireMember } from '@/lib/guards'
import { computeLevel } from '@/lib/gamification'
import { commentSubtree, likePointsByAuthor } from '@/lib/comment-tree'
import type { CommentView } from '@/types/feed'

type CommentResult = { success: true; commentId: string } | { success: false; error: string }

/** Add a comment or reply. Thin adapter: session → principal → comments service. */
export async function createComment(
  input: { postId: string; parentId?: string | null; body: string },
  options: ContentOptions = {},
): Promise<CommentResult> {
  const principal = await principalFromSession()
  if (!principal.ok) return { success: false, error: principal.error }
  const result = await createCommentService(principal.value, input, options)
  if (!result.ok) return { success: false, error: result.error }
  revalidatePath('/[communitySlug]/community', 'page')
  revalidatePath('/[communitySlug]/community/post/[postId]', 'page')
  return { success: true, commentId: result.commentId }
}

export async function deleteComment(commentId: string): Promise<{ success: boolean; error?: string }> {
  const ctx = await requireMember()
  if (!ctx.ok) return { success: false, error: ctx.error }

  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    select: { author_id: true, post_id: true, post: { select: { community_id: true } } },
  })
  if (!comment || comment.post.community_id !== ctx.value.community.id) {
    return { success: false, error: 'Comment not found.' }
  }
  if (comment.author_id !== ctx.value.userId && !ctx.value.canModerate) {
    return { success: false, error: 'You can only delete your own comments.' }
  }

  await prisma.$transaction(async (tx) => {
    // Deleting a comment cascades to its whole reply subtree, so the post's count,
    // the reply authors' like points and the notifications must all cover the subtree.
    const siblings = await tx.comment.findMany({
      where: { post_id: comment.post_id },
      select: { id: true, parent_id: true, author_id: true, like_count: true },
    })
    const removed = commentSubtree(siblings, commentId)
    const removedIds = removed.map((c) => c.id)

    for (const [authorId, points] of likePointsByAuthor(removed)) {
      const author = await tx.profile.update({
        where: { id: authorId },
        data: { points: { decrement: points } },
        select: { points: true },
      })
      await tx.profile.update({
        where: { id: authorId },
        data: { level: computeLevel(Math.max(0, author.points)) },
      })
    }

    await tx.notification.deleteMany({ where: { comment_id: { in: removedIds } } })
    await tx.comment.delete({ where: { id: commentId } })
    await tx.post.update({
      where: { id: comment.post_id },
      data: { comment_count: { decrement: removedIds.length } },
    })
  })

  revalidatePath('/[communitySlug]/community', 'page')
  revalidatePath('/[communitySlug]/community/post/[postId]', 'page')
  // Staff replies are part of the post's indexed answer; re-index without them.
  await requestIndex({ kind: 'post', refId: comment.post_id, communityId: ctx.value.community.id })
  return { success: true }
}

/**
 * Pin or unpin a top-level comment (admins only). A post has at most one pinned
 * comment, so pinning a new one replaces the old one in the same transaction.
 */
export async function togglePinComment(commentId: string): Promise<{ success: boolean; error?: string }> {
  const ctx = await requireMember()
  if (!ctx.ok) return { success: false, error: ctx.error }
  if (!ctx.value.canModerate) return { success: false, error: 'Only admins and moderators can pin comments.' }

  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    select: { post_id: true, parent_id: true, pinned_at: true, post: { select: { community_id: true } } },
  })
  if (!comment || comment.post.community_id !== ctx.value.community.id) {
    return { success: false, error: 'Comment not found.' }
  }
  if (comment.parent_id) return { success: false, error: 'Only top-level comments can be pinned.' }

  const isPinning = comment.pinned_at === null
  await prisma.$transaction(async (tx) => {
    if (isPinning) {
      await tx.comment.updateMany({
        where: { post_id: comment.post_id, pinned_at: { not: null } },
        data: { pinned_at: null },
      })
    }
    await tx.comment.update({
      where: { id: commentId },
      data: { pinned_at: isPinning ? new Date() : null },
    })
  })

  revalidatePath('/[communitySlug]/community/post/[postId]', 'page')
  return { success: true }
}

/** Read all comments for a post as view models, oldest first. */
export async function getComments(postId: string, communityId?: string): Promise<CommentView[]> {
  const ctx = await requireMember(communityId)
  if (!ctx.ok) return []
  const viewerId = ctx.value.userId

  // Scope to the caller's community: a post id from another community reads as empty.
  const comments = await prisma.comment.findMany({
    where: { post_id: postId, post: { community_id: ctx.value.community.id } },
    orderBy: { created_at: 'asc' },
    select: {
      id: true,
      body: true,
      created_at: true,
      pinned_at: true,
      like_count: true,
      parent_id: true,
      author: {
        select: {
          id: true,
          full_name: true,
          handle: true,
          avatar_url: true,
          points: true,
          community_admin_of: { where: { community_id: ctx.value.community.id }, select: { role: true } },
        },
      },
      likes: { where: { user_id: viewerId }, select: { id: true } },
    },
  })

  return comments.map((c) => ({
    id: c.id,
    body: c.body,
    createdAt: c.created_at.toISOString(),
    likeCount: c.like_count,
    likedByMe: c.likes.length > 0,
    parentId: c.parent_id,
    isPinned: c.pinned_at !== null,
    author: {
      id: c.author.id,
      name: c.author.full_name ?? 'Member',
      handle: c.author.handle,
      avatarUrl: c.author.avatar_url,
      level: computeLevel(c.author.points),
      role: c.author.community_admin_of[0]?.role ?? null,
    },
  }))
}
