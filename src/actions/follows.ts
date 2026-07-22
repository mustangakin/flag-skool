'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireMember } from '@/lib/guards'

type FollowResult =
  | { success: true; following: boolean; followerCount: number }
  | { success: false; error: string }

/** Follow or unfollow another member. */
export async function toggleFollow(followeeId: string): Promise<FollowResult> {
  const ctx = await requireMember()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const followerId = ctx.value.userId

  if (followerId === followeeId) return { success: false, error: 'You cannot follow yourself.' }

  const target = await prisma.profile.findUnique({ where: { id: followeeId }, select: { handle: true } })
  if (!target) return { success: false, error: 'Member not found.' }

  const existing = await prisma.follow.findUnique({
    where: { follower_id_followee_id: { follower_id: followerId, followee_id: followeeId } },
    select: { id: true },
  })

  if (existing) {
    await prisma.follow.delete({ where: { id: existing.id } })
  } else {
    await prisma.follow.create({ data: { follower_id: followerId, followee_id: followeeId } })
  }

  const followerCount = await prisma.follow.count({ where: { followee_id: followeeId } })
  if (target.handle) revalidatePath(`/u/${target.handle}`)
  return { success: true, following: !existing, followerCount }
}
