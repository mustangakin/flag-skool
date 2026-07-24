'use server'

import { prisma } from '@/lib/prisma'
import { requireCommunityAdmin } from '@/lib/guards'
import { computeLevel } from '@/lib/gamification'

type Result = { success: true; csv: string; filename: string } | { success: false; error: string }

/** Escape a value for CSV (quotes doubled, field quoted when it contains a delimiter). */
function cell(value: string | number | null): string {
  const s = value === null ? '' : String(value)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Export this community's members as CSV. Admin-guarded, community-scoped. */
export async function exportMembersCsv(): Promise<Result> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { community } = ctx.value

  const rows = await prisma.membership.findMany({
    where: { community_id: community.id },
    orderBy: { joined_at: 'asc' },
    select: {
      status: true,
      joined_at: true,
      user: {
        select: {
          full_name: true,
          handle: true,
          location: true,
          points: true,
          last_seen_at: true,
        },
      },
    },
  })

  const header = ['Name', 'Handle', 'Status', 'Level', 'Points', 'Location', 'Joined', 'Last seen']
  const lines = [header.join(',')]

  for (const r of rows) {
    lines.push(
      [
        cell(r.user.full_name ?? 'Member'),
        cell(r.user.handle),
        cell(r.status),
        cell(computeLevel(r.user.points)),
        cell(r.user.points),
        cell(r.user.location),
        cell(r.joined_at.toISOString().slice(0, 10)),
        cell(r.user.last_seen_at ? r.user.last_seen_at.toISOString().slice(0, 10) : null),
      ].join(','),
    )
  }

  const date = new Date().toISOString().slice(0, 10)
  return {
    success: true,
    csv: lines.join('\n'),
    filename: `${community.slug}-members-${date}.csv`,
  }
}
