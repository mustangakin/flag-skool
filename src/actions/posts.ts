'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requireMember } from '@/lib/guards'
import { computeLevel } from '@/lib/gamification'
import { createAdminClient } from '@/lib/supabase/admin'
import { optimizeImageUpload } from '@/lib/image-upload'
import { MAX_UPLOAD_BYTES } from '@/lib/shrink-image'
import {
  MAX_POST_VIDEO_BYTES,
  parsePostMedia,
  POST_VIDEO_BUCKET,
  postImagePrefix,
  postVideoPrefix,
  toPostMedia,
} from '@/lib/post-media'
import { videoExtension } from '@/lib/video'
import { toPollView } from '@/lib/poll'
import { createPostSchema, pinLimitError, updatePostSchema, votePollSchema } from '@/lib/validations/post'
import type { FeedCursor, FeedPage, PollView, PostView } from '@/types/feed'
import type { CommunityRole } from '@/lib/community-roles'

const FEED_PAGE_SIZE = 20

const MEDIA_BUCKET = 'community-assets'
const MEDIA_CACHE_SECONDS = String(60 * 60 * 24 * 365)

// Shared shape used by the mapper below.
const postInclude = {
  author: {
    select: {
      id: true,
      full_name: true,
      handle: true,
      avatar_url: true,
      points: true,
      // Staff rows are few per user; toPostView picks the post's community.
      community_admin_of: { select: { community_id: true, role: true } },
    },
  },
  category: { select: { id: true, name: true, emoji: true } },
  comments: {
    take: 4,
    orderBy: { created_at: 'desc' as const },
    select: { author: { select: { id: true, full_name: true, avatar_url: true } } },
  },
  poll: {
    include: {
      options: {
        orderBy: { sort_order: 'asc' as const },
        include: {
          _count: { select: { votes: true } },
        },
      },
    },
  },
} as const

type PostWithIncludes = {
  id: string
  community_id: string
  title: string | null
  body: string
  attachment_path: string | null
  attachment_kind: 'image' | 'video' | 'link' | null
  media: Prisma.JsonValue
  is_pinned: boolean
  like_count: number
  comment_count: number
  created_at: Date
  last_activity_at: Date
  author: {
    id: string
    full_name: string | null
    handle: string | null
    avatar_url: string | null
    points: number
    community_admin_of: { community_id: string; role: CommunityRole }[]
  }
  category: { id: string; name: string; emoji: string | null } | null
  comments: { author: { id: string; full_name: string | null; avatar_url: string | null } }[]
  poll: {
    id: string
    options: {
      id: string
      text: string
      _count: { votes: number }
    }[]
  } | null
}

function toPostView(
  post: PostWithIncludes,
  likedPostIds: Set<string>,
  pollVotes: Map<string, string>
): PostView {
  const seen = new Set<string>()
  const recentCommenters = post.comments
    .filter((c) => {
      if (seen.has(c.author.id)) return false
      seen.add(c.author.id)
      return true
    })
    .map((c) => ({ id: c.author.id, name: c.author.full_name ?? 'Member', avatarUrl: c.author.avatar_url }))

  let pollView: PollView | null = null
  if (post.poll) {
    pollView = toPollView({
      id: post.poll.id,
      rawOptions: post.poll.options.map((o) => ({
        id: o.id,
        text: o.text,
        voteCount: o._count.votes,
      })),
      myVoteOptionId: pollVotes.get(post.poll.id) ?? null,
    })
  }

  return {
    id: post.id,
    title: post.title,
    body: post.body,
    media: parsePostMedia(post.media, post.attachment_kind === 'image' ? post.attachment_path : null),
    poll: pollView,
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
      role: post.author.community_admin_of.find((a) => a.community_id === post.community_id)?.role ?? null,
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

async function userPollVotesMap(userId: string, pollIds: string[]): Promise<Map<string, string>> {
  if (pollIds.length === 0) return new Map()
  const votes = await prisma.pollVote.findMany({
    where: { user_id: userId, poll_id: { in: pollIds } },
    select: { poll_id: true, option_id: true },
  })
  return new Map(votes.map((v) => [v.poll_id, v.option_id]))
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
  const pollIds = allRows.flatMap((p) => (p.poll ? [p.poll.id] : []))
  const [liked, pollVotes] = await Promise.all([
    likedPostIdSet(userId, allRows.map((p) => p.id)),
    userPollVotesMap(userId, pollIds),
  ])

  const last = pageRows[pageRows.length - 1]
  const nextCursor: FeedCursor | null =
    hasMore && last ? { lastActivityAt: last.last_activity_at.toISOString(), id: last.id } : null

  return {
    posts: pageRows.map((p) => toPostView(p, liked, pollVotes)),
    pinned: pinned.map((p) => toPostView(p, liked, pollVotes)),
    nextCursor,
  }
}

/** Read a single post as a view model, or null if not visible to the member. */
export async function getPost(postId: string, communityId?: string): Promise<PostView | null> {
  const ctx = await requireMember(communityId)
  if (!ctx.ok) return null

  const post = await prisma.post.findUnique({ where: { id: postId }, include: postInclude })
  if (!post || post.community_id !== ctx.value.community.id) return null

  const pollIds = post.poll ? [post.poll.id] : []
  const [liked, pollVotes] = await Promise.all([
    likedPostIdSet(ctx.value.userId, [post.id]),
    userPollVotesMap(ctx.value.userId, pollIds),
  ])
  return toPostView(post, liked, pollVotes)
}

type MutationResult = { success: true; postId: string } | { success: false; error: string }

/**
 * Upload one image or GIF for a post the member is writing, and return its
 * public URL for the composer to send back with createPost. Photos are resized
 * and stored as WebP; GIFs are kept as-is so they still animate.
 */
export async function uploadPostImage(
  formData: FormData,
): Promise<{ success: true; url: string } | { success: false; error: string }> {
  const ctx = await requireMember()
  if (!ctx.ok) return { success: false, error: ctx.error }

  const file = formData.get('file')
  if (!(file instanceof File) || file.size === 0) return { success: false, error: 'No file provided.' }
  if (file.size > MAX_UPLOAD_BYTES) return { success: false, error: 'Images must be under 4 MB.' }
  if (!file.type.startsWith('image/')) return { success: false, error: 'Only images and GIFs can be attached.' }

  let image
  try {
    image = await optimizeImageUpload(Buffer.from(await file.arrayBuffer()), 'gallery')
  } catch {
    return { success: false, error: 'That image could not be read. Try a JPG, PNG, WebP or GIF.' }
  }

  const { community, userId } = ctx.value
  const path = `${community.id}/posts/${userId}-${randomUUID()}.${image.ext}`
  const admin = createAdminClient()
  const { error } = await admin.storage
    .from(MEDIA_BUCKET)
    .upload(path, image.buffer, { contentType: image.contentType, cacheControl: MEDIA_CACHE_SECONDS })
  if (error) {
    console.error('[uploadPostImage] storage upload failed', error)
    return { success: false, error: 'Upload failed. Try again.' }
  }

  return { success: true, url: admin.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl }
}

/** Content types the post-videos bucket accepts, by file extension. */
const VIDEO_CONTENT_TYPES: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/x-m4v',
  webm: 'video/webm',
  mov: 'video/quicktime',
}

type VideoUploadResult =
  | { success: true; signedUrl: string; contentType: string; url: string }
  | { success: false; error: string }

/**
 * A one-time URL for the browser to upload a post video straight to Storage;
 * 50 MB is far over what our own server accepts. The post-videos bucket holds
 * the same size limit, so a client that lies about `size` is still refused.
 */
export async function getPostVideoUploadUrl(file: { name: string; size: number }): Promise<VideoUploadResult> {
  const ctx = await requireMember()
  if (!ctx.ok) return { success: false, error: ctx.error }

  if (!(file.size > 0)) return { success: false, error: 'That video file is empty.' }
  if (file.size > MAX_POST_VIDEO_BYTES) return { success: false, error: 'Videos must be under 50 MB. Longer videos work well as a YouTube or Loom link.' }
  const ext = videoExtension(file.name)
  const contentType = ext ? VIDEO_CONTENT_TYPES[ext] : undefined
  if (!ext || !contentType) return { success: false, error: 'Upload an MP4, MOV or WebM video.' }

  const { community, userId } = ctx.value
  const path = `${community.id}/${userId}-${randomUUID()}.${ext}`
  const bucket = createAdminClient().storage.from(POST_VIDEO_BUCKET)
  const { data, error } = await bucket.createSignedUploadUrl(path)
  if (error || !data) {
    console.error('[getPostVideoUploadUrl] could not sign upload', error)
    return { success: false, error: 'Video uploads are unavailable right now.' }
  }
  return { success: true, signedUrl: data.signedUrl, contentType, url: bucket.getPublicUrl(path).data.publicUrl }
}

/** Storage paths (bucket → paths) of a post's own uploads, never another community's files. */
function uploadedPaths(media: Prisma.JsonValue, communityId: string): Record<string, string[]> {
  const images = postImagePrefix(communityId)
  const videos = postVideoPrefix(communityId)
  const inside = (url: string | null, prefix: string | null, root: string) =>
    url && prefix && url.startsWith(prefix) ? [`${root}${url.slice(prefix.length)}`] : []

  const byBucket: Record<string, string[]> = { [MEDIA_BUCKET]: [], [POST_VIDEO_BUCKET]: [] }
  for (const m of parsePostMedia(media, null)) {
    if (m.kind === 'image') byBucket[MEDIA_BUCKET].push(...inside(m.url, images, `${communityId}/posts/`))
    if (m.kind === 'clip') {
      byBucket[POST_VIDEO_BUCKET].push(...inside(m.url, videos, `${communityId}/`))
      byBucket[MEDIA_BUCKET].push(...inside(m.poster, images, `${communityId}/posts/`))
    }
  }
  return byBucket
}

export async function createPost(input: {
  title?: string
  body: string
  categoryId?: string | null
  media?: unknown[]
  poll?: { options: string[] } | null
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

  const media = toPostMedia(parsed.data.media, community.id)
  if (!media.ok) return { success: false, error: media.error }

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

  const pollData = parsed.data.poll
    ? {
        create: {
          options: {
            create: parsed.data.poll.options.map((text, idx) => ({
              text,
              sort_order: idx,
            })),
          },
        },
      }
    : undefined

  const post = await prisma.post.create({
    data: {
      community_id: community.id,
      author_id: userId,
      category_id: categoryId,
      title: parsed.data.title ?? null,
      body: parsed.data.body,
      media: media.media,
      last_activity_at: new Date(),
      ...(pollData ? { poll: pollData } : {}),
    },
    select: { id: true },
  })

  revalidatePath('/[communitySlug]/community', 'page')
  return { success: true, postId: post.id }
}

/** Record or change the member's vote on a poll option. */
export async function votePoll(input: {
  pollId: string
  optionId: string
}): Promise<{ success: true } | { success: false; error: string }> {
  const parsed = votePollSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: 'Invalid vote.' }
  }

  const ctx = await requireMember()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { community, userId } = ctx.value

  const poll = await prisma.poll.findUnique({
    where: { id: parsed.data.pollId },
    select: {
      id: true,
      post: { select: { community_id: true } },
      options: { select: { id: true } },
    },
  })

  if (!poll || poll.post.community_id !== community.id) {
    return { success: false, error: 'Poll not found.' }
  }

  const optionExists = poll.options.some((o) => o.id === parsed.data.optionId)
  if (!optionExists) {
    return { success: false, error: 'Invalid poll option.' }
  }

  await prisma.pollVote.upsert({
    where: {
      poll_id_user_id: {
        poll_id: poll.id,
        user_id: userId,
      },
    },
    create: {
      poll_id: poll.id,
      option_id: parsed.data.optionId,
      user_id: userId,
    },
    update: {
      option_id: parsed.data.optionId,
    },
  })

  revalidatePath('/[communitySlug]/community', 'page')
  return { success: true }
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
    select: { author_id: true, community_id: true, like_count: true, media: true },
  })
  if (!post || post.community_id !== ctx.value.community.id) {
    return { success: false, error: 'Post not found.' }
  }
  if (post.author_id !== ctx.value.userId && !ctx.value.canModerate) {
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
    // Notifications hold a bare post_id (no FK), so they don't cascade.
    await tx.notification.deleteMany({ where: { post_id: postId } })
    await tx.post.delete({ where: { id: postId } })
  })

  // Best effort: a leftover file is harmless, so a storage error doesn't fail the delete.
  const admin = createAdminClient()
  for (const [bucket, paths] of Object.entries(uploadedPaths(post.media, post.community_id))) {
    if (paths.length === 0) continue
    const { error } = await admin.storage.from(bucket).remove(paths)
    if (error) console.error('[deletePost] could not remove attachments', bucket, error)
  }

  revalidatePath('/[communitySlug]/community', 'page')
  revalidatePath('/[communitySlug]/community/post/[postId]', 'page')
  return { success: true }
}

export async function togglePin(postId: string): Promise<{ success: boolean; error?: string }> {
  const ctx = await requireMember()
  if (!ctx.ok) return { success: false, error: ctx.error }
  if (!ctx.value.canModerate) return { success: false, error: 'Only admins and moderators can pin posts.' }

  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { is_pinned: true, community_id: true },
  })
  if (!post || post.community_id !== ctx.value.community.id) {
    return { success: false, error: 'Post not found.' }
  }

  const nextPinned = !post.is_pinned
  if (nextPinned) {
    const pinnedCount = await prisma.post.count({
      where: { community_id: post.community_id, is_pinned: true },
    })
    const limitError = pinLimitError(pinnedCount)
    if (limitError) return { success: false, error: limitError }
  }

  await prisma.post.update({
    where: { id: postId },
    data: { is_pinned: nextPinned, pinned_at: nextPinned ? new Date() : null },
  })

  revalidatePath('/[communitySlug]/community', 'page')
  revalidatePath('/[communitySlug]/community/post/[postId]', 'page')
  return { success: true }
}
