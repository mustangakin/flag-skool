import 'server-only'

import { prisma } from '@/lib/prisma'
import { computeLevel } from '@/lib/gamification'
import { toPostMedia } from '@/lib/post-media'
import { createPostSchema } from '@/lib/validations/post'
import type { Principal } from '@/server/principal'
import { notifyMentions } from '@/server/services/mentions'
import { emitContentCreated, type ContentOptions } from '@/server/services/content-events'

export type CreatePostServiceInput = {
  title?: string
  body: string
  categoryId?: string | null
  media?: unknown[]
  poll?: { options: string[] } | null
}

export type ServiceResult<T> = ({ ok: true } & T) | { ok: false; error: string }

/**
 * Create a feed post as `principal`. Validates input, enforces the posting
 * level and admin-only categories, writes the post (with its poll) and the
 * mention notifications in one transaction, then fires the content event.
 */
export async function createPost(
  principal: Principal,
  input: CreatePostServiceInput,
  options: ContentOptions = {},
): Promise<ServiceResult<{ postId: string }>> {
  const parsed = createPostSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid post.' }
  }
  if (!principal.isMember) return { ok: false, error: 'You must be a member to do that.' }
  const { community, userId, isAdmin } = principal

  // Posting can be gated behind a level (admins always bypass).
  if (!isAdmin && community.post_min_level > 1) {
    const author = await prisma.profile.findUnique({ where: { id: userId }, select: { points: true } })
    if (computeLevel(author?.points ?? 0) < community.post_min_level) {
      return { ok: false, error: `Posting unlocks at level ${community.post_min_level}.` }
    }
  }

  const media = toPostMedia(parsed.data.media, community.id)
  if (!media.ok) return { ok: false, error: media.error }

  const categoryId = parsed.data.categoryId ?? null
  if (categoryId) {
    const category = await prisma.postCategory.findFirst({
      where: { id: categoryId, community_id: community.id },
      select: { admin_only_posting: true },
    })
    if (!category) return { ok: false, error: 'Category not found.' }
    if (category.admin_only_posting && !isAdmin) {
      return { ok: false, error: 'Only admins can post in this category.' }
    }
  }

  const pollData = parsed.data.poll
    ? {
        create: {
          options: {
            create: parsed.data.poll.options.map((text, idx) => ({ text, sort_order: idx })),
          },
        },
      }
    : undefined

  const text = [parsed.data.title, parsed.data.body].filter(Boolean).join('\n')
  const post = await prisma.$transaction(async (tx) => {
    const created = await tx.post.create({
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
    await notifyMentions(tx, { text, communityId: community.id, actorId: userId, postId: created.id })
    return created
  })

  await emitContentCreated({ kind: 'post', principal, postId: post.id, text, options })
  return { ok: true, postId: post.id }
}
