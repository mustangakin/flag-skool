'use server'

import { requestIndex } from '@/server/agent/jobs'
import { revalidatePath } from 'next/cache'
import type { Event } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requireMember } from '@/lib/guards'
import { eventSchema, type EventInput } from '@/lib/validations/event'
import { dayKeyInTz } from '@/lib/dates'
import { formatEventRangeLong, formatEventRangeShort, shortTime } from '@/lib/event-details'

export type EventView = {
  id: string
  title: string
  description: string | null
  location: string | null
  coverUrl: string | null
  startsAtISO: string
  endsAtISO: string | null
  dayKey: string // calendar date in the viewer's timezone
  timeLabel: string // "10pm"
  rangeLabel: string // "Wednesday, September 23rd @ 12am - 1am"
  shortRangeLabel: string // "Wed, Sep 23 @ 12am - 1am"
  hasEnded: boolean
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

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

/** Covers must be images this community uploaded to our own storage. */
function isOwnCoverUrl(url: string, communityId: string): boolean {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!base) return false
  return url.startsWith(`${base}/storage/v1/object/public/community-assets/${communityId}/event-`)
}

type ParsedEvent =
  | { ok: true; data: { title: string; description: string | null; location: string | null; startsAt: Date; endsAt: Date | null; coverUrl: string | null } }
  | { ok: false; error: string }

function parseEventInput(input: EventInput, communityId: string): ParsedEvent {
  const parsed = eventSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid event.' }
  const p = parsed.data

  const startsAt = parseDateTime(p.startsAt)
  if (!startsAt) return { ok: false, error: 'Invalid start time.' }
  const endsAt = p.endsAt ? parseDateTime(p.endsAt) : null
  if (p.endsAt && !endsAt) return { ok: false, error: 'Invalid end time.' }
  if (endsAt && endsAt <= startsAt) return { ok: false, error: 'The event must end after it starts.' }

  const coverUrl = p.coverUrl ?? null
  if (coverUrl && !isOwnCoverUrl(coverUrl, communityId)) {
    return { ok: false, error: 'Upload the cover image again.' }
  }

  return {
    ok: true,
    data: {
      title: p.title,
      description: p.description || null,
      location: p.location || null,
      startsAt,
      endsAt,
      coverUrl,
    },
  }
}

function revalidateEventPages() {
  revalidatePath('/[communitySlug]/calendar', 'page')
  revalidatePath('/[communitySlug]/community', 'page')
}

export async function createEvent(input: EventInput): Promise<MutationResult> {
  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: admin.error }

  const parsed = parseEventInput(input, admin.ctx.community.id)
  if (!parsed.ok) return { success: false, error: parsed.error }
  const e = parsed.data

  const event = await prisma.event.create({
    data: {
      community_id: admin.ctx.community.id,
      creator_id: admin.ctx.userId,
      title: e.title,
      description: e.description,
      location: e.location,
      starts_at: e.startsAt,
      ends_at: e.endsAt,
      cover_image_path: e.coverUrl,
    },
    select: { id: true },
  })

  revalidateEventPages()
  await requestIndex({ kind: 'event', refId: event.id, communityId: admin.ctx.community.id })
  return { success: true, eventId: event.id }
}

export async function updateEvent(eventId: string, input: EventInput): Promise<MutationResult> {
  const admin = await requireAdmin()
  if (!admin.ok) return { success: false, error: admin.error }

  const existing = await prisma.event.findUnique({ where: { id: eventId }, select: { community_id: true } })
  if (!existing || existing.community_id !== admin.ctx.community.id) {
    return { success: false, error: 'Event not found.' }
  }

  const parsed = parseEventInput(input, admin.ctx.community.id)
  if (!parsed.ok) return { success: false, error: parsed.error }
  const e = parsed.data

  await prisma.event.update({
    where: { id: eventId },
    data: {
      title: e.title,
      description: e.description,
      location: e.location,
      starts_at: e.startsAt,
      ends_at: e.endsAt,
      cover_image_path: e.coverUrl,
    },
  })

  revalidateEventPages()
  await requestIndex({ kind: 'event', refId: eventId, communityId: admin.ctx.community.id })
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
  revalidateEventPages()
  await requestIndex({ kind: 'event', refId: eventId, communityId: admin.ctx.community.id })
  return { success: true }
}

function toEventView(e: Event, timeZone: string): EventView {
  return {
    id: e.id,
    title: e.title,
    description: e.description,
    location: e.location,
    coverUrl: e.cover_image_path,
    startsAtISO: e.starts_at.toISOString(),
    endsAtISO: e.ends_at?.toISOString() ?? null,
    dayKey: dayKeyInTz(e.starts_at, timeZone),
    timeLabel: shortTime(e.starts_at, timeZone),
    rangeLabel: formatEventRangeLong(e.starts_at, e.ends_at, timeZone),
    shortRangeLabel: formatEventRangeShort(e.starts_at, e.ends_at, timeZone),
    hasEnded: (e.ends_at && e.ends_at > e.starts_at ? e.ends_at : e.starts_at).getTime() < Date.now(),
  }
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

  // Widen the range on each side to catch timezone edge cases and the grid's
  // leading/trailing days from the neighbouring months.
  const rangeStart = new Date(Date.UTC(year, month, 1))
  rangeStart.setUTCDate(rangeStart.getUTCDate() - 8)
  const rangeEnd = new Date(Date.UTC(year, month + 1, 1))
  rangeEnd.setUTCDate(rangeEnd.getUTCDate() + 15)

  const events = await prisma.event.findMany({
    where: { community_id: ctx.value.community.id, starts_at: { gte: rangeStart, lt: rangeEnd } },
    orderBy: { starts_at: 'asc' },
  })

  return events.map((e) => toEventView(e, timeZone))
}

/** One event of this community (for the popup / a shared ?event= link), or null. */
export async function getEventById(
  eventId: string,
  timeZone: string,
  communityId?: string,
): Promise<EventView | null> {
  // Ids are UUIDs; anything else (a mangled shared link) would make Postgres throw.
  if (!UUID_RE.test(eventId)) return null
  const ctx = await requireMember(communityId)
  if (!ctx.ok) return null

  const event = await prisma.event.findFirst({
    where: { id: eventId, community_id: ctx.value.community.id },
  })
  return event ? toEventView(event, timeZone) : null
}

/** The event happening now or next (for the feed banner), or null. */
export async function getNextUpcomingEvent(
  communityId?: string,
): Promise<{ id: string; title: string; startsAtISO: string } | null> {
  const ctx = await requireMember(communityId)
  if (!ctx.ok) return null

  const now = new Date()
  const event = await prisma.event.findFirst({
    where: {
      community_id: ctx.value.community.id,
      // Keep showing an event while it is running ("is happening now").
      OR: [{ starts_at: { gte: now } }, { starts_at: { lt: now }, ends_at: { gt: now } }],
    },
    orderBy: { starts_at: 'asc' },
    select: { id: true, title: true, starts_at: true },
  })
  if (!event) return null
  return { id: event.id, title: event.title, startsAtISO: event.starts_at.toISOString() }
}
