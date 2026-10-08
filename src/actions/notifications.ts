'use server'

import { revalidatePath } from 'next/cache'
import type { Prisma } from '@prisma/client'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getCommunityBySlug } from '@/lib/community'
import { notificationHref, notificationText } from '@/lib/notifications'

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
 * Notifications for the community the bell is in. Legacy rows with no
 * community (written before notifications were scoped) still show everywhere.
 */
async function scopeFor(userId: string, slug: string | undefined): Promise<Prisma.NotificationWhereInput> {
  const community = slug ? await getCommunityBySlug(slug) : null
  if (!community) return { user_id: userId }
  return { user_id: userId, OR: [{ community_id: community.id }, { community_id: null }] }
}

export async function getNotifications(slug?: string): Promise<{ items: NotificationView[]; unread: number }> {
  const userId = await currentUserId()
  if (!userId) return { items: [], unread: 0 }
  const where = await scopeFor(userId, slug)

  const [rows, unread] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 20,
      select: {
        id: true,
        kind: true,
        post_id: true,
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

  return {
    unread,
    items: rows.map((n) => ({
      id: n.id,
      actorName:
        n.actor_kind === 'agent'
          ? (n.community?.agent?.display_name ?? 'Co-Host')
          : (n.actor?.full_name ?? 'Someone'),
      actorAvatar: n.actor?.avatar_url ?? null,
      actorIsAgent: n.actor_kind === 'agent',
      text: notificationText(n.kind, { onComment: n.comment_id !== null }),
      href: notificationHref({ communitySlug: n.community?.slug ?? slug ?? null, postId: n.post_id }),
      read: n.read_at !== null,
      createdAt: n.created_at.toISOString(),
    })),
  }
}

export async function markNotificationsRead(slug?: string): Promise<void> {
  const userId = await currentUserId()
  if (!userId) return
  const where = await scopeFor(userId, slug)
  await prisma.notification.updateMany({
    where: { ...where, read_at: null },
    data: { read_at: new Date() },
  })
  revalidatePath('/[communitySlug]/community', 'page')
}
