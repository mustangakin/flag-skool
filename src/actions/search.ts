'use server'

import { prisma } from '@/lib/prisma'
import { requireMember } from '@/lib/guards'

export type SearchResults = {
  posts: { id: string; title: string; snippet: string }[]
  members: { id: string; handle: string | null; name: string; avatarUrl: string | null }[]
  courses: { slug: string; title: string }[]
}

const EMPTY: SearchResults = { posts: [], members: [], courses: [] }

/** Community-wide search across posts, members, and courses (ILIKE, MVP). */
export async function searchCommunity(query: string): Promise<SearchResults> {
  const q = query.trim()
  if (q.length < 2) return EMPTY

  const ctx = await requireMember()
  if (!ctx.ok) return EMPTY
  const { community } = ctx.value

  const [posts, memberships, courses] = await Promise.all([
    prisma.post.findMany({
      where: {
        community_id: community.id,
        OR: [{ title: { contains: q, mode: 'insensitive' } }, { body: { contains: q, mode: 'insensitive' } }],
      },
      orderBy: { last_activity_at: 'desc' },
      take: 5,
      select: { id: true, title: true, body: true },
    }),
    prisma.membership.findMany({
      where: {
        community_id: community.id,
        status: 'active',
        user: {
          OR: [
            { full_name: { contains: q, mode: 'insensitive' } },
            { handle: { contains: q, mode: 'insensitive' } },
          ],
        },
      },
      take: 5,
      select: { user: { select: { id: true, full_name: true, handle: true, avatar_url: true } } },
    }),
    prisma.course.findMany({
      where: { community_id: community.id, status: 'published', title: { contains: q, mode: 'insensitive' } },
      take: 5,
      select: { slug: true, title: true },
    }),
  ])

  return {
    posts: posts.map((p) => ({
      id: p.id,
      title: p.title ?? p.body.slice(0, 60),
      snippet: p.body.slice(0, 100),
    })),
    members: memberships.map((m) => ({
      id: m.user.id,
      handle: m.user.handle,
      name: m.user.full_name ?? 'Member',
      avatarUrl: m.user.avatar_url,
    })),
    courses,
  }
}
