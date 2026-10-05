import 'server-only'

import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { computeLevel } from '@/lib/gamification'
import type { CommunityRole } from '@/lib/community-roles'

import type { MemberFilter, MemberSort, MemberStatus } from '@/types/members'

export type { MemberFilter, MemberSort, MemberStatus }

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
  status: string
  /** Staff role in this community; null for plain members. */
  role: CommunityRole | null
}

export type MemberQuery = {
  filter?: MemberFilter
  /** Only honored for admins; members always see active-only. */
  status?: MemberStatus
  sort?: MemberSort
  isAdmin?: boolean
}

export type MemberCounts = { members: number; admins: number; online: number }

const ONLINE_WINDOW_MS = 5 * 60 * 1000
const PAGE_SIZE = 30

export async function getMemberCounts(communityId: string): Promise<MemberCounts> {
  const online = new Date(Date.now() - ONLINE_WINDOW_MS)
  const [members, admins, onlineCount] = await Promise.all([
    prisma.membership.count({ where: { community_id: communityId, status: 'active' } }),
    prisma.membership.count({
      where: { community_id: communityId, status: 'active', user: staffOf(communityId) },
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

/** Members with a staff role (owner, admin or moderator) in this community. */
function staffOf(communityId: string): Prisma.ProfileWhereInput {
  return { community_admin_of: { some: { community_id: communityId } } }
}

/** Sort clause for the members list. */
function orderFor(sort: MemberSort): Prisma.MembershipOrderByWithRelationInput {
  switch (sort) {
    case 'oldest':
      return { joined_at: 'asc' }
    case 'name':
      return { user: { full_name: 'asc' } }
    case 'level':
      return { user: { points: 'desc' } }
    case 'recent':
    default:
      return { joined_at: 'desc' }
  }
}

export async function getMembers(
  communityId: string,
  filter: MemberFilter,
  query: MemberQuery = {},
): Promise<MemberRow[]> {
  const onlineSince = new Date(Date.now() - ONLINE_WINDOW_MS)
  const isAdmin = query.isAdmin ?? false

  const userFilter: Prisma.ProfileWhereInput =
    filter === 'admins'
      ? staffOf(communityId)
      : filter === 'online'
        ? { online_visible: true, last_seen_at: { gte: onlineSince } }
        : {}

  // Non-admins only ever see active members; admins may inspect other statuses.
  const status = isAdmin ? (query.status ?? 'active') : 'active'
  const statusWhere =
    status === 'all' ? {} : { status: status as Prisma.EnumMembershipStatusFilter['equals'] }

  const rows = await prisma.membership.findMany({
    where: { community_id: communityId, ...statusWhere, user: userFilter },
    orderBy: orderFor(query.sort ?? 'oldest'),
    take: PAGE_SIZE,
    select: {
      joined_at: true,
      status: true,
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
          community_admin_of: { where: { community_id: communityId }, select: { role: true } },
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
      status: row.status,
      role: u.community_admin_of[0]?.role ?? null,
    }
  })
}
