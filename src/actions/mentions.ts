'use server'

import { prisma } from '@/lib/prisma'
import { requireMember } from '@/lib/guards'
import { COHOST_HANDLE } from '@/lib/mentions'
import { isCohostConfigured } from '@/server/agent/config'

export type MentionCandidate = {
  kind: 'agent' | 'member'
  handle: string
  name: string
  avatarUrl: string | null
}

const MAX_CANDIDATES = 6

/**
 * Members of the current community whose handle or name matches `query`, for
 * the @mention autocomplete. Members without a handle can't be mentioned.
 */
export async function searchMentionCandidates(query: string): Promise<MentionCandidate[]> {
  const q = query.trim().toLowerCase().slice(0, 30)
  const ctx = await requireMember()
  if (!ctx.ok) return []
  const { community, userId } = ctx.value

  const memberships = await prisma.membership.findMany({
    where: {
      community_id: community.id,
      status: 'active',
      user_id: { not: userId },
      user: {
        handle: { not: null },
        archived_at: null,
        ...(q
          ? { OR: [{ handle: { startsWith: q } }, { full_name: { contains: q, mode: 'insensitive' as const } }] }
          : {}),
      },
    },
    orderBy: { user: { last_seen_at: { sort: 'desc', nulls: 'last' } } },
    take: MAX_CANDIDATES,
    select: { user: { select: { handle: true, full_name: true, avatar_url: true } } },
  })

  const members = memberships.map((m) => ({
    kind: 'member' as const,
    handle: m.user.handle!,
    name: m.user.full_name ?? m.user.handle!,
    avatarUrl: m.user.avatar_url,
  }))

  // Co-Host leads the list when it's on and matches what's been typed.
  const agent = isCohostConfigured()
    ? await prisma.communityAgent.findUnique({
        where: { community_id: community.id },
        select: { enabled: true, display_name: true },
      })
    : null
  const agentMatches =
    agent?.enabled && (COHOST_HANDLE.startsWith(q) || agent.display_name.toLowerCase().includes(q))
  const agentCandidate: MentionCandidate[] = agentMatches
    ? [{ kind: 'agent', handle: COHOST_HANDLE, name: agent.display_name, avatarUrl: null }]
    : []
  return [...agentCandidate, ...members].slice(0, MAX_CANDIDATES)
}
