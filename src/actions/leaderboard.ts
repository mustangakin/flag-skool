'use server'

import { prisma } from '@/lib/prisma'
import { requireMember } from '@/lib/guards'
import { computeLevel } from '@/lib/gamification'

export type LeaderboardPeriod = '7d' | '30d' | 'all'

export type LeaderboardEntry = {
  rank: number
  userId: string
  name: string
  handle: string | null
  avatarUrl: string | null
  level: number
  score: number
}

export type LevelDistribution = { level: number; count: number; pct: number }[]

const WINDOW_DAYS: Record<Exclude<LeaderboardPeriod, 'all'>, number> = { '7d': 7, '30d': 30 }
const TOP_N = 30

/**
 * Leaderboard for a period. All-time ranks by denormalized points; 7d/30d rank
 * by likes *received* within the window (computed from Like.created_at, the
 * source of truth — self-likes excluded, matching the points rule).
 */
export async function getLeaderboard(
  period: LeaderboardPeriod,
  communityId?: string,
): Promise<LeaderboardEntry[]> {
  const ctx = await requireMember(communityId)
  if (!ctx.ok) return []
  const { community } = ctx.value

  if (period === 'all') {
    const members = await prisma.membership.findMany({
      where: { community_id: community.id, status: 'active', user: { points: { gt: 0 } } },
      orderBy: { user: { points: 'desc' } },
      take: TOP_N,
      select: {
        user: { select: { id: true, full_name: true, handle: true, avatar_url: true, points: true } },
      },
    })
    return members.map((m, i) => ({
      rank: i + 1,
      userId: m.user.id,
      name: m.user.full_name ?? 'Member',
      handle: m.user.handle,
      avatarUrl: m.user.avatar_url,
      level: computeLevel(m.user.points),
      score: m.user.points,
    }))
  }

  const windowStart = new Date(Date.now() - WINDOW_DAYS[period] * 24 * 60 * 60 * 1000)
  const likes = await prisma.like.findMany({
    where: { created_at: { gte: windowStart } },
    select: {
      user_id: true,
      post: { select: { author_id: true, community_id: true } },
      comment: { select: { author_id: true, post: { select: { community_id: true } } } },
    },
  })

  const tally = new Map<string, number>()
  for (const like of likes) {
    const authorId = like.post?.author_id ?? like.comment?.author_id
    const communityId = like.post?.community_id ?? like.comment?.post.community_id
    if (!authorId || communityId !== community.id) continue
    if (authorId === like.user_id) continue // self-like earns nothing
    tally.set(authorId, (tally.get(authorId) ?? 0) + 1)
  }

  const ranked = [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, TOP_N)
  if (ranked.length === 0) return []

  const profiles = await prisma.profile.findMany({
    where: { id: { in: ranked.map(([id]) => id) } },
    select: { id: true, full_name: true, handle: true, avatar_url: true, points: true },
  })
  const byId = new Map(profiles.map((p) => [p.id, p]))

  return ranked.map(([userId, score], i) => {
    const p = byId.get(userId)
    return {
      rank: i + 1,
      userId,
      name: p?.full_name ?? 'Member',
      handle: p?.handle ?? null,
      avatarUrl: p?.avatar_url ?? null,
      level: computeLevel(p?.points ?? 0),
      score,
    }
  })
}

/** Share of active members at each level 1–9, for the leaderboards grid. */
export async function getLevelDistribution(communityId?: string): Promise<LevelDistribution> {
  const ctx = await requireMember(communityId)
  if (!ctx.ok) return []
  const { community } = ctx.value

  const grouped = await prisma.membership.groupBy({
    by: ['user_id'],
    where: { community_id: community.id, status: 'active' },
  })
  const total = grouped.length || 1

  const members = await prisma.profile.findMany({
    where: { id: { in: grouped.map((g) => g.user_id) } },
    select: { level: true },
  })

  const counts = new Map<number, number>()
  for (const m of members) counts.set(m.level, (counts.get(m.level) ?? 0) + 1)

  return Array.from({ length: 9 }, (_, i) => {
    const level = i + 1
    const count = counts.get(level) ?? 0
    return { level, count, pct: Math.round((count / total) * 100) }
  })
}
