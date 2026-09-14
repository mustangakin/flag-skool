'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireMember } from '@/lib/guards'
import { eventSchema } from '@/lib/validations/event'
import { dayKeyInTz, formatTimeInTz } from '@/lib/dates'

export type EventView = {
  id: string
  title: string
  description: string | null
  location: string | null
  startsAtISO: string
  endsAtISO: string | null
  dayKey: string // calendar date in the viewer's timezone
  timeLabel: string
}

type MutationResult = { success: true; eventId: string } | { success: false; error: string }

function parseDateTime(value: string): Date | null {
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

async function requireAdmin() {
  const ctx = await requireMember()
  if (!ctx.ok) return { ok: false as const, error: ctx.error }
  if (!ctx.value.isAdmin) return { ok: false as const, error: 'Only admins can manage events.' }
  return { ok: true as const, ctx: ctx.value }
}

export async function createEvent(input: {
  title: string
  description?: string | null
  location?: string | null
  startsAt: string
  endsAt?: string | null
}): Promise<MutationResult> {
  const parsed = eventSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid event.' }

  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: admin.error }

  const startsAt = parseDateTime(parsed.data.startsAt)
  if (!startsAt) return { success: false, error: 'Invalid start time.' }
  const endsAt = parsed.data.endsAt ? parseDateTime(parsed.data.endsAt) : null

  const event = await prisma.event.create({
    data: {
      community_id: admin.ctx.community.id,
      creator_id: admin.ctx.userId,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      location: parsed.data.location ?? null,
      starts_at: startsAt,
      ends_at: endsAt,
    },
    select: { id: true },
  })

  revalidatePath('/[communitySlug]/calendar', 'page')
  return { success: true, eventId: event.id }
}

export async function updateEvent(
  eventId: string,
  input: { title: string; description?: string | null; location?: string | null; startsAt: string; endsAt?: string | null },
): Promise<MutationResult> {
  const parsed = eventSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid event.' }

  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: admin.error }

  const existing = await prisma.event.findUnique({ where: { id: eventId }, select: { community_id: true } })
  if (!existing || existing.community_id !== admin.ctx.community.id) {
    return { success: false, error: 'Event not found.' }
  }

  const startsAt = parseDateTime(parsed.data.startsAt)
  if (!startsAt) return { success: false, error: 'Invalid start time.' }

  await prisma.event.update({
    where: { id: eventId },
    data: {
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      location: parsed.data.location ?? null,
      starts_at: startsAt,
      ends_at: parsed.data.endsAt ? parseDateTime(parsed.data.endsAt) : null,
    },
  })

  revalidatePath('/[communitySlug]/calendar', 'page')
  return { success: true, eventId }
}

export async function deleteEvent(eventId: string): Promise<{ success: boolean; error?: string }> {
  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: admin.error }

  const existing = await prisma.event.findUnique({ where: { id: eventId }, select: { community_id: true } })
  if (!existing || existing.community_id !== admin.ctx.community.id) {
    return { success: false, error: 'Event not found.' }
  }

  await prisma.event.delete({ where: { id: eventId } })
  revalidatePath('/[communitySlug]/calendar', 'page')
  return { success: true }
}

/** Events overlapping the given month, bucketed by the viewer's timezone. */
export async function getEventsForMonth(
  year: number,
  month: number,
  timeZone: string,
  communityId?: string,
): Promise<EventView[]> {
  const ctx = await requireMember(communityId)
  if (!ctx.ok) return []

  // Widen the range by a day on each side to catch timezone edge cases.
  const rangeStart = new Date(Date.UTC(year, month, 1))
  rangeStart.setUTCDate(rangeStart.getUTCDate() - 8)
  const rangeEnd = new Date(Date.UTC(year, month + 1, 1))
  rangeEnd.setUTCDate(rangeEnd.getUTCDate() + 8)

  const events = await prisma.event.findMany({
    where: { community_id: ctx.value.community.id, starts_at: { gte: rangeStart, lt: rangeEnd } },
    orderBy: { starts_at: 'asc' },
  })

  return events.map((e) => ({
    id: e.id,
    title: e.title,
    description: e.description,
    location: e.location,
    startsAtISO: e.starts_at.toISOString(),
    endsAtISO: e.ends_at?.toISOString() ?? null,
    dayKey: dayKeyInTz(e.starts_at, timeZone),
    timeLabel: formatTimeInTz(e.starts_at, timeZone),
  }))
}

/** The next upcoming event (for the feed banner), or null. */
export async function getNextUpcomingEvent(
  communityId?: string,
): Promise<{ id: string; title: string; startsAtISO: string } | null> {
  const ctx = await requireMember(communityId)
  if (!ctx.ok) return null

  const event = await prisma.event.findFirst({
    where: { community_id: ctx.value.community.id, starts_at: { gte: new Date() } },
    orderBy: { starts_at: 'asc' },
    select: { id: true, title: true, starts_at: true },
  })
  if (!event) return null
  return { id: event.id, title: event.title, startsAtISO: event.starts_at.toISOString() }
}
