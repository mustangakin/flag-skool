'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireMember } from '@/lib/guards'
import { createClient } from '@/lib/supabase/server'
import { computeLevel } from '@/lib/gamification'

export type ThreadSummary = {
  id: string
  otherName: string
  otherHandle: string | null
  otherAvatar: string | null
  lastMessage: string | null
  lastAt: string
  unread: number
}

export type ChatMessageView = {
  id: string
  body: string
  mine: boolean
  createdAt: string
}

/** Canonical ordering so a thread between two users is unique regardless of who starts it. */
function canonical(x: string, y: string): [string, string] {
  return x < y ? [x, y] : [y, x]
}

async function viewerLevel(userId: string): Promise<number> {
  const p = await prisma.profile.findUnique({ where: { id: userId }, select: { points: true } })
  return computeLevel(p?.points ?? 0)
}

type StartResult = { success: true; threadId: string } | { success: false; error: string }

/** Get or create a 1:1 thread with another member. Requires chat to be unlocked. */
export async function startThread(otherUserId: string): Promise<StartResult> {
  const ctx = await requireMember()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { userId, community } = ctx.value

  if (otherUserId === userId) return { success: false, error: 'You cannot message yourself.' }
  if ((await viewerLevel(userId)) < community.chat_unlock_level) {
    return { success: false, error: `Chat unlocks at level ${community.chat_unlock_level}.` }
  }

  const otherMembership = await prisma.membership.findUnique({
    where: { community_id_user_id: { community_id: community.id, user_id: otherUserId } },
    select: { status: true },
  })
  if (otherMembership?.status !== 'active') return { success: false, error: 'Member not found.' }

  const [a, b] = canonical(userId, otherUserId)
  const thread = await prisma.chatThread.upsert({
    where: { a_id_b_id: { a_id: a, b_id: b } },
    update: {},
    create: { a_id: a, b_id: b },
    select: { id: true },
  })
  return { success: true, threadId: thread.id }
}

/** All threads for the current member, most recent first. */
export async function getThreads(communityId?: string): Promise<ThreadSummary[]> {
  const ctx = await requireMember(communityId)
  if (!ctx.ok) return []
  const { userId } = ctx.value

  const threads = await prisma.chatThread.findMany({
    where: { OR: [{ a_id: userId }, { b_id: userId }] },
    orderBy: { last_message_at: 'desc' },
    take: 50,
    select: {
      id: true,
      last_message_at: true,
      a: { select: { id: true, full_name: true, handle: true, avatar_url: true } },
      b: { select: { id: true, full_name: true, handle: true, avatar_url: true } },
      messages: { orderBy: { created_at: 'desc' }, take: 1, select: { body: true } },
    },
  })

  const summaries = await Promise.all(
    threads.map(async (t) => {
      const other = t.a.id === userId ? t.b : t.a
      const unread = await prisma.chatMessage.count({
        where: { thread_id: t.id, sender_id: { not: userId }, read_at: null },
      })
      return {
        id: t.id,
        otherName: other.full_name ?? 'Member',
        otherHandle: other.handle,
        otherAvatar: other.avatar_url,
        lastMessage: t.messages[0]?.body ?? null,
        lastAt: t.last_message_at.toISOString(),
        unread,
      }
    }),
  )
  return summaries
}

/**
 * Total unread messages across all of the caller's threads. Chat has no
 * community scope (ChatThread isn't tied to a community_id), so this only
 * needs the viewer to be signed in — not an active member of any particular
 * community, which `requireMember` would wrongly require.
 */
export async function getUnreadChatCount(): Promise<number> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return 0

  return prisma.chatMessage.count({
    where: {
      sender_id: { not: user.id },
      read_at: null,
      thread: { OR: [{ a_id: user.id }, { b_id: user.id }] },
    },
  })
}

async function assertParticipant(threadId: string, userId: string): Promise<boolean> {
  const t = await prisma.chatThread.findUnique({ where: { id: threadId }, select: { a_id: true, b_id: true } })
  return !!t && (t.a_id === userId || t.b_id === userId)
}

/** Messages for a thread (participant only). Marks incoming messages read. */
export async function getMessages(threadId: string): Promise<ChatMessageView[]> {
  const ctx = await requireMember()
  if (!ctx.ok) return []
  const { userId } = ctx.value
  if (!(await assertParticipant(threadId, userId))) return []

  const messages = await prisma.chatMessage.findMany({
    where: { thread_id: threadId },
    orderBy: { created_at: 'asc' },
    take: 200,
    select: { id: true, body: true, sender_id: true, created_at: true },
  })

  await prisma.chatMessage.updateMany({
    where: { thread_id: threadId, sender_id: { not: userId }, read_at: null },
    data: { read_at: new Date() },
  })

  return messages.map((m) => ({
    id: m.id,
    body: m.body,
    mine: m.sender_id === userId,
    createdAt: m.created_at.toISOString(),
  }))
}

type SendResult = { success: true } | { success: false; error: string }

export async function sendMessage(threadId: string, body: string): Promise<SendResult> {
  const text = body.trim()
  if (text.length === 0) return { success: false, error: 'Message is empty.' }
  if (text.length > 5000) return { success: false, error: 'Message is too long.' }

  const ctx = await requireMember()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { userId, community } = ctx.value

  if ((await viewerLevel(userId)) < community.chat_unlock_level) {
    return { success: false, error: `Chat unlocks at level ${community.chat_unlock_level}.` }
  }
  if (!(await assertParticipant(threadId, userId))) return { success: false, error: 'Thread not found.' }

  await prisma.$transaction([
    prisma.chatMessage.create({ data: { thread_id: threadId, sender_id: userId, body: text } }),
    prisma.chatThread.update({ where: { id: threadId }, data: { last_message_at: new Date() } }),
  ])

  revalidatePath('/[communitySlug]/chat', 'page')
  return { success: true }
}
