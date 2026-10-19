import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { computeLevel } from '@/lib/gamification'

/** What the site header needs to render the signed-in account menu. */
export type NavUser = {
  /** Lets the account menu link to the profile even before a handle exists. */
  id: string
  name: string
  handle: string | null
  avatarUrl: string | null
  level: number
} | null

/** Header profile for a known user id; null when the profile row is missing. */
export async function getNavUser(userId: string): Promise<NavUser> {
  const profile = await prisma.profile.findUnique({
    where: { id: userId },
    select: { full_name: true, handle: true, avatar_url: true, points: true },
  })
  if (!profile) return null
  return {
    id: userId,
    name: profile.full_name ?? 'Member',
    handle: profile.handle,
    avatarUrl: profile.avatar_url,
    level: computeLevel(profile.points),
  }
}

/** Header profile for whoever is signed in on this request, or null for guests. */
export async function getCurrentNavUser(): Promise<NavUser> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }))
  if (!user) return null
  return getNavUser(user.id)
}
