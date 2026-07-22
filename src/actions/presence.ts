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

  await prisma.profile.update({
    where: { id: user.id },
    data: { last_seen_at: new Date() },
  })
}
