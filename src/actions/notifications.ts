'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

export type NotificationView = {
  id: string
  actorName: string
  actorAvatar: string | null
  text: string
  postId: string | null
  read: boolean
  createdAt: string
}

const KIND_TEXT: Record<string, string> = {
  like: 'liked your post',
  comment: 'commented on your post',
  reply: 'replied to your comment',
}

async function currentUserId(): Promise<string | null> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user?.id ?? null
}

export async function getNotifications(): Promise<{ items: NotificationView[]; unread: number }> {
  const userId = await currentUserId()
  if (!userId) return { items: [], unread: 0 }

  const [rows, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      take: 20,
      select: {
        id: true,
        kind: true,
        post_id: true,
        read_at: true,
        created_at: true,
        actor: { select: { full_name: true, avatar_url: true } },
      },
    }),
    prisma.notification.count({ where: { user_id: userId, read_at: null } }),
  ])

  return {
    unread,
    items: rows.map((n) => ({
      id: n.id,
      actorName: n.actor.full_name ?? 'Someone',
      actorAvatar: n.actor.avatar_url,
      text: KIND_TEXT[n.kind] ?? 'interacted with you',
      postId: n.post_id,
      read: n.read_at !== null,
      createdAt: n.created_at.toISOString(),
    })),
  }
}

export async function markNotificationsRead(): Promise<void> {
  const userId = await currentUserId()
  if (!userId) return
  await prisma.notification.updateMany({
    where: { user_id: userId, read_at: null },
    data: { read_at: new Date() },
  })
  revalidatePath('/[communitySlug]/community', 'page')
}
