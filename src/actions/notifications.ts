'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import type { Prisma } from '@prisma/client'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getCommunityBySlug } from '@/lib/community'
import { notificationHref, notificationText } from '@/lib/notification-text'

export type NotificationView = {
  id: string
  actorName: string
  actorAvatar: string | null
  /** True when Co-Host (the AI assistant) is the actor. */
  actorIsAgent: boolean
  text: string
  /** Where the item opens, in the community it happened in. Null when there's nothing to open. */
  href: string | null
  read: boolean
  createdAt: string
}

async function currentUserId(): Promise<string | null> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user?.id ?? null
}

/**
 * Scope a user's notifications to one community. Rows created before
 * notifications carried a community (community_id null) still show everywhere.
 */
async function scopeWhere(userId: string, slug: string): Promise<Prisma.NotificationWhereInput | null> {
  const community = await getCommunityBySlug(slug)
  if (!community) return null
  return { user_id: userId, OR: [{ community_id: community.id }, { community_id: null }] }
}

export async function getNotifications(slug: string): Promise<{ items: NotificationView[]; unread: number }> {
  const userId = await currentUserId()
  if (!userId) return { items: [], unread: 0 }
  const where = await scopeWhere(userId, slug)
  if (!where) return { items: [], unread: 0 }

  const [rows, unread] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 20,
      select: {
        id: true,
        kind: true,
        post_id: true,
        course_id: true,
        comment_id: true,
        read_at: true,
        created_at: true,
        actor_kind: true,
        actor: { select: { full_name: true, avatar_url: true } },
        community: { select: { slug: true, agent: { select: { display_name: true } } } },
      },
    }),
    prisma.notification.count({ where: { ...where, read_at: null } }),
  ])

  // One query for the courses referenced by classroom notifications.
  const courseIds = Array.from(new Set(rows.map((r) => r.course_id).filter((id): id is string => !!id)))
  const courses = courseIds.length
    ? await prisma.course.findMany({ where: { id: { in: courseIds } }, select: { id: true, slug: true, title: true } })
    : []
  const courseById = new Map(courses.map((c) => [c.id, c]))

  return {
    unread,
    items: rows.map((n) => {
      const course = n.course_id ? courseById.get(n.course_id) : undefined
      return {
        id: n.id,
        actorName: n.actor_kind === 'agent' ? (n.community?.agent?.display_name ?? 'Co-Host') : (n.actor?.full_name ?? 'Someone'),
        actorAvatar: n.actor?.avatar_url ?? null,
        actorIsAgent: n.actor_kind === 'agent',
        text: notificationText(n.kind, course?.title ?? { onComment: n.comment_id !== null }),
        href: notificationHref({ communitySlug: n.community?.slug ?? slug, postId: n.post_id, courseSlug: course?.slug ?? null }),
        read: n.read_at !== null,
        createdAt: n.created_at.toISOString(),
      }
    }),
  }
}

export async function markNotificationsRead(slug: string): Promise<void> {
  const userId = await currentUserId()
  if (!userId) return
  const where = await scopeWhere(userId, slug)
  if (!where) return
  await prisma.notification.updateMany({
    where: { ...where, read_at: null },
    data: { read_at: new Date() },
  })
  revalidatePath('/[communitySlug]/community', 'page')
}

const digestSchema = z.object({ optIn: z.boolean() })

/** Turn the occasional email digest on or off for the signed-in member. */
export async function setDigestOptIn(
  input: z.infer<typeof digestSchema>,
): Promise<{ success: true } | { success: false; error: string }> {
  const parsed = digestSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: 'Invalid preference.' }

  const userId = await currentUserId()
  if (!userId) return { success: false, error: 'You must be signed in.' }

  await prisma.profile.update({
    where: { id: userId },
    data: {
      digest_opt_in: parsed.data.optIn,
      // Opting in starts the window now, so the first digest doesn't replay old activity.
      ...(parsed.data.optIn && { digest_last_sent_at: new Date() }),
    },
  })
  revalidatePath('/settings/notifications')
  return { success: true }
}
