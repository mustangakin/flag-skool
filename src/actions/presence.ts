'use server'

import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

const THROTTLE_MS = 60 * 1000

/**
 * Mark the current user as recently active. Throttled server-side so rapid
 * pings collapse to at most one write per minute. Drives the "online" indicator.
 */
export async function touchLastSeen(): Promise<void> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return

  const profile = await prisma.profile.findUnique({
    where: { id: user.id },
    select: { last_seen_at: true },
  })
  const last = profile?.last_seen_at?.getTime() ?? 0
  if (Date.now() - last < THROTTLE_MS) return

  const now = new Date()
  await prisma.$transaction([
    prisma.profile.update({
      where: { id: user.id },
      data: { last_seen_at: now },
    }),
    // One row per user per Lagos calendar day — the platform console's
    // DAU/WAU/MAU source. skipDuplicates makes repeat pings a no-op.
    prisma.userActivityDay.createMany({
      data: [{ user_id: user.id, day: lagosDay(now) }],
      skipDuplicates: true,
    }),
  ])
}

/** Midnight (as a UTC date) of `when`'s calendar day in Africa/Lagos. */
function lagosDay(when: Date): Date {
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(when) // YYYY-MM-DD
  return new Date(`${ymd}T00:00:00Z`)
}
