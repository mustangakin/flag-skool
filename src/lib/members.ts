import 'server-only'

import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { computeLevel } from '@/lib/gamification'

export type MemberFilter = 'all' | 'admins' | 'online'

export type MemberRow = {
  id: string
  name: string
  handle: string | null
  avatarUrl: string | null
  bio: string | null
  location: string | null
  level: number
  online: boolean
  joinedAt: string
}

export type MemberCounts = { members: number; admins: number; online: number }

const ONLINE_WINDOW_MS = 5 * 60 * 1000
const PAGE_SIZE = 30

export async function getMemberCounts(communityId: string): Promise<MemberCounts> {
  const online = new Date(Date.now() - ONLINE_WINDOW_MS)
  const [members, admins, onlineCount] = await Promise.all([
    prisma.membership.count({ where: { community_id: communityId, status: 'active' } }),
    prisma.membership.count({
      where: { community_id: communityId, status: 'active', user: { role: { in: ['creator', 'admin'] } } },
    }),
    prisma.membership.count({
      where: {
        community_id: communityId,
        status: 'active',
        user: { online_visible: true, last_seen_at: { gte: online } },
      },
    }),
  ])
  return { members, admins, online: onlineCount }
}

export async function getMembers(communityId: string, filter: MemberFilter): Promise<MemberRow[]> {
  const onlineSince = new Date(Date.now() - ONLINE_WINDOW_MS)

  const userFilter: Prisma.ProfileWhereInput =
    filter === 'admins'
      ? { role: { in: ['creator', 'admin'] } }
      : filter === 'online'
        ? { online_visible: true, last_seen_at: { gte: onlineSince } }
        : {}

  const rows = await prisma.membership.findMany({
    where: { community_id: communityId, status: 'active', user: userFilter },
    orderBy: { joined_at: 'asc' },
    take: PAGE_SIZE,
    select: {
      joined_at: true,
      user: {
        select: {
          id: true,
          full_name: true,
          handle: true,
          avatar_url: true,
          bio: true,
          location: true,
          points: true,
          last_seen_at: true,
          online_visible: true,
        },
      },
    },
  })

  return rows.map((row) => {
    const u = row.user
    const online =
      u.online_visible && u.last_seen_at !== null && u.last_seen_at.getTime() >= onlineSince.getTime()
    return {
      id: u.id,
      name: u.full_name ?? 'Member',
      handle: u.handle,
      avatarUrl: u.avatar_url,
      bio: u.bio,
      location: u.location,
      level: computeLevel(u.points),
      online,
      joinedAt: row.joined_at.toISOString(),
    }
  })
}
