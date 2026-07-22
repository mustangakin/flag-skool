import 'server-only'

import type { Community } from '@prisma/client'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getCommunity } from '@/lib/community'

export type MemberContext = {
  userId: string
  community: Community
  isAdmin: boolean
}

type GuardResult<T> = { ok: true; value: T } | { ok: false; error: string }

/**
 * Server-action gate: ensures the caller is signed in AND an active member of
 * the primary community. This is the primary authorization check for all
 * community mutations (RLS is defense-in-depth; Prisma connects with a role
 * that bypasses it).
 */
export async function requireMember(): Promise<GuardResult<MemberContext>> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: 'You must be signed in.' }

  const community = await getCommunity()
  if (!community) return { ok: false, error: 'Community not found.' }

  const [membership, profile] = await Promise.all([
    prisma.membership.findUnique({
      where: { community_id_user_id: { community_id: community.id, user_id: user.id } },
      select: { status: true },
    }),
    prisma.profile.findUnique({ where: { id: user.id }, select: { role: true } }),
  ])

  if (membership?.status !== 'active') {
    return { ok: false, error: 'You must be a member to do that.' }
  }

  const isAdmin = profile?.role === 'admin' || profile?.role === 'creator'
  return { ok: true, value: { userId: user.id, community, isAdmin } }
}
