'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireMember } from '@/lib/guards'
import { computeLevel } from '@/lib/gamification'
import { createCommentSchema } from '@/lib/validations/post'
import { commentSubtree, likePointsByAuthor } from '@/lib/comment-tree'
import type { CommentView } from '@/types/feed'

type CommentResult = { success: true; commentId: string } | { success: false; error: string }

/**
 * Add a comment (or one-level reply). One transaction: inserts the comment,
 * bumps the post's comment_count and last_activity_at (so it rises in the feed),
 * and notifies the post author (unless they commented on their own post).
 */
export async function createComment(input: {
  postId: string
  parentId?: string | null
  body: string
}): Promise<CommentResult> {
  const parsed = createCommentSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid comment.' }
  }

  const ctx = await requireMember()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { userId, community } = ctx.value

  const post = await prisma.post.findUnique({
    where: { id: parsed.data.postId },
    select: { id: true, author_id: true, community_id: true },
  })
  if (!post || post.community_id !== community.id) {
    return { success: false, error: 'Post not found.' }
  }

  // If replying, the parent must belong to the same post.
  let parentAuthorId: string | null = null
  if (parsed.data.parentId) {
    const parent = await prisma.comment.findUnique({
      where: { id: parsed.data.parentId },
      select: { post_id: true, author_id: true },
    })
    if (!parent || parent.post_id !== post.id) {
      return { success: false, error: 'Parent comment not found.' }
    }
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
    // A reply notifies the comment's author ('reply'); the post author hears
    // about any new comment on their post ('comment'). Nobody is notified twice
    // or about their own activity.
    const recipients = new Map<string, 'reply' | 'comment'>()
    if (parentAuthorId && parentAuthorId !== userId) recipients.set(parentAuthorId, 'reply')
    if (post.author_id !== userId && !recipients.has(post.author_id)) recipients.set(post.author_id, 'comment')
    if (recipients.size > 0) {
      await tx.notification.createMany({
        data: Array.from(recipients, ([recipientId, kind]) => ({
          user_id: recipientId,
          actor_id: userId,
          kind,
          community_id: community.id,
          post_id: post.id,
          comment_id: created.id,
        })),
      })
    }
    return created
  })

  revalidatePath('/[communitySlug]/community', 'page')
  revalidatePath('/[communitySlug]/community/post/[postId]', 'page')
  return { success: true, commentId: comment.id }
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
