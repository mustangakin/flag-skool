'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireMember } from '@/lib/guards'
import { computeLevel } from '@/lib/gamification'
import { createPostSchema, updatePostSchema } from '@/lib/validations/post'
import type { FeedCursor, FeedPage, PostView } from '@/types/feed'

const FEED_PAGE_SIZE = 20

// Shared shape used by the mapper below.
const postInclude = {
  author: { select: { id: true, full_name: true, handle: true, avatar_url: true, points: true, role: true } },
  category: { select: { id: true, name: true, emoji: true } },
  comments: {
    take: 4,
    orderBy: { created_at: 'desc' as const },
    select: { author: { select: { id: true, full_name: true, avatar_url: true } } },
  },
} as const

type PostWithIncludes = {
  id: string
  title: string | null
  body: string
  attachment_path: string | null
  attachment_kind: 'image' | 'video' | 'link' | null
  is_pinned: boolean
  like_count: number
  comment_count: number
  created_at: Date
  last_activity_at: Date
  author: { id: string; full_name: string | null; handle: string | null; avatar_url: string | null; points: number; role: string }
  category: { id: string; name: string; emoji: string | null } | null
  comments: { author: { id: string; full_name: string | null; avatar_url: string | null } }[]
}

function toPostView(post: PostWithIncludes, likedPostIds: Set<string>): PostView {
  const seen = new Set<string>()
  const recentCommenters = post.comments
    .filter((c) => {
      if (seen.has(c.author.id)) return false
      seen.add(c.author.id)
      return true
    })
    .map((c) => ({ id: c.author.id, name: c.author.full_name ?? 'Member', avatarUrl: c.author.avatar_url }))

  return {
    id: post.id,
    title: post.title,
    body: post.body,
    attachmentPath: post.attachment_path,
    attachmentKind: post.attachment_kind,
    isPinned: post.is_pinned,
    likeCount: post.like_count,
    commentCount: post.comment_count,
    likedByMe: likedPostIds.has(post.id),
    createdAt: post.created_at.toISOString(),
    lastActivityAt: post.last_activity_at.toISOString(),
    author: {
      id: post.author.id,
      name: post.author.full_name ?? 'Member',
      handle: post.author.handle,
      avatarUrl: post.author.avatar_url,
      level: computeLevel(post.author.points),
      isAdmin: post.author.role === 'admin' || post.author.role === 'creator',
    },
    category: post.category,
    recentCommenters,
  }
}

async function likedPostIdSet(userId: string, postIds: string[]): Promise<Set<string>> {
  if (postIds.length === 0) return new Set()
  const likes = await prisma.like.findMany({
    where: { user_id: userId, post_id: { in: postIds } },
    select: { post_id: true },
  })
  return new Set(likes.map((l) => l.post_id!).filter(Boolean))
}

type GetFeedArgs = {
  categorySlug?: string | null
  cursor?: FeedCursor | null
}

/**
 * Cursor-paginated community feed. Pinned posts are fetched separately and
 * returned only on the first page (cursor null); the paginated body excludes
 * them and is ordered by last activity (keyset on last_activity_at, id).
 */
export async function getFeed(
  { categorySlug, cursor }: GetFeedArgs = {},
  communityId?: string,
): Promise<FeedPage> {
  const ctx = await requireMember(communityId)
  if (!ctx.ok) return { posts: [], pinned: [], nextCursor: null }
  const { community, userId } = ctx.value

  const categoryFilter = categorySlug
    ? { category: { slug: categorySlug, community_id: community.id } }
    : {}

  const pinned = cursor
    ? []
    : await prisma.post.findMany({
        where: { community_id: community.id, is_pinned: true, ...categoryFilter },
        orderBy: [{ pinned_at: 'desc' }, { created_at: 'desc' }],
        include: postInclude,
      })

  const keyset = cursor
    ? {
        OR: [
          { last_activity_at: { lt: new Date(cursor.lastActivityAt) } },
          { last_activity_at: new Date(cursor.lastActivityAt), id: { lt: cursor.id } },
        ],
      }
    : {}

  const rows = await prisma.post.findMany({
    where: { community_id: community.id, is_pinned: false, ...categoryFilter, ...keyset },
    orderBy: [{ last_activity_at: 'desc' }, { id: 'desc' }],
    take: FEED_PAGE_SIZE + 1,
    include: postInclude,
  })

  const hasMore = rows.length > FEED_PAGE_SIZE
  const pageRows = hasMore ? rows.slice(0, FEED_PAGE_SIZE) : rows

  const allRows = [...pinned, ...pageRows]
  const liked = await likedPostIdSet(userId, allRows.map((p) => p.id))

  const last = pageRows[pageRows.length - 1]
  const nextCursor: FeedCursor | null =
    hasMore && last ? { lastActivityAt: last.last_activity_at.toISOString(), id: last.id } : null

  return {
    posts: pageRows.map((p) => toPostView(p, liked)),
    pinned: pinned.map((p) => toPostView(p, liked)),
    nextCursor,
  }
}

/** Read a single post as a view model, or null if not visible to the member. */
export async function getPost(postId: string, communityId?: string): Promise<PostView | null> {
  const ctx = await requireMember(communityId)
  if (!ctx.ok) return null

  const post = await prisma.post.findUnique({ where: { id: postId }, include: postInclude })
  if (!post || post.community_id !== ctx.value.community.id) return null

  const liked = await likedPostIdSet(ctx.value.userId, [post.id])
  return toPostView(post, liked)
}

type MutationResult = { success: true; postId: string } | { success: false; error: string }

export async function createPost(input: {
  title?: string
  body: string
  categoryId?: string | null
}): Promise<MutationResult> {
  const parsed = createPostSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid post.' }
  }

  const ctx = await requireMember()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { community, userId, isAdmin } = ctx.value

  // Posting can be gated behind a level (admins always bypass).
  if (!isAdmin && community.post_min_level > 1) {
    const author = await prisma.profile.findUnique({ where: { id: userId }, select: { points: true } })
    if (computeLevel(author?.points ?? 0) < community.post_min_level) {
      return { success: false, error: `Posting unlocks at level ${community.post_min_level}.` }
    }
  }

  const categoryId = parsed.data.categoryId ?? null
  if (categoryId) {
    const category = await prisma.postCategory.findFirst({
      where: { id: categoryId, community_id: community.id },
      select: { admin_only_posting: true },
    })
    if (!category) return { success: false, error: 'Category not found.' }
    if (category.admin_only_posting && !isAdmin) {
      return { success: false, error: 'Only admins can post in this category.' }
    }
  }

  const post = await prisma.post.create({
    data: {
      community_id: community.id,
      author_id: userId,
      category_id: categoryId,
      title: parsed.data.title ?? null,
      body: parsed.data.body,
      last_activity_at: new Date(),
    },
    select: { id: true },
  })

  revalidatePath('/[communitySlug]/community', 'page')
  return { success: true, postId: post.id }
}

export async function updatePost(input: {
  postId: string
  title?: string
  body: string
  categoryId?: string | null
}): Promise<MutationResult> {
  const parsed = updatePostSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid post.' }
  }

  const ctx = await requireMember()
  if (!ctx.ok) return { success: false, error: ctx.error }

  const post = await prisma.post.findUnique({
    where: { id: parsed.data.postId },
    select: { author_id: true, community_id: true },
  })
  if (!post || post.community_id !== ctx.value.community.id) {
    return { success: false, error: 'Post not found.' }
  }
  if (post.author_id !== ctx.value.userId && !ctx.value.isAdmin) {
    return { success: false, error: 'You can only edit your own posts.' }
  }

  await prisma.post.update({
    where: { id: parsed.data.postId },
    data: {
      title: parsed.data.title ?? null,
      body: parsed.data.body,
      category_id: parsed.data.categoryId ?? null,
    },
  })

  revalidatePath('/[communitySlug]/community', 'page')
  revalidatePath('/[communitySlug]/community/post/[postId]', 'page')
  return { success: true, postId: parsed.data.postId }
}

export async function deletePost(postId: string): Promise<{ success: boolean; error?: string }> {
  const ctx = await requireMember()
  if (!ctx.ok) return { success: false, error: ctx.error }

  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { author_id: true, community_id: true, like_count: true },
  })
  if (!post || post.community_id !== ctx.value.community.id) {
    return { success: false, error: 'Post not found.' }
  }
  if (post.author_id !== ctx.value.userId && !ctx.value.isAdmin) {
    return { success: false, error: 'You can only delete your own posts.' }
  }

  // Decrement the author's denormalized points by the likes this post earned,
  // then delete (cascades comments + likes). Keeps the all-time score honest.
  await prisma.$transaction(async (tx) => {
    if (post.like_count > 0) {
      const author = await tx.profile.update({
        where: { id: post.author_id },
        data: { points: { decrement: post.like_count } },
        select: { points: true },
      })
      await tx.profile.update({
        where: { id: post.author_id },
        data: { level: computeLevel(Math.max(0, author.points)) },
      })
    }
    await tx.post.delete({ where: { id: postId } })
  })

  revalidatePath('/[communitySlug]/community', 'page')
  return { success: true }
}

export async function togglePin(postId: string): Promise<{ success: boolean; error?: string }> {
  const ctx = await requireMember()
  if (!ctx.ok) return { success: false, error: ctx.error }
  if (!ctx.value.isAdmin) return { success: false, error: 'Only admins can pin posts.' }

  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { is_pinned: true, community_id: true },
  })
  if (!post || post.community_id !== ctx.value.community.id) {
    return { success: false, error: 'Post not found.' }
  }

  const nextPinned = !post.is_pinned
  await prisma.post.update({
    where: { id: postId },
    data: { is_pinned: nextPinned, pinned_at: nextPinned ? new Date() : null },
  })

  revalidatePath('/[communitySlug]/community', 'page')
  return { success: true }
}
