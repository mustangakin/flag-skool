/**
 * Pure helpers for showing an event: Skool-style time labels in the viewer's
 * timezone, what kind of location it is, and "Add to calendar" links/files.
 */

export type LocationKind = 'zoom' | 'meet' | 'link' | 'address'

export type EventLocation = {
  kind: LocationKind
  /** Where a click should go: the meeting link, or Google Maps for an address. */
  href: string
  label: string
}

export const LOCATION_KINDS: { kind: LocationKind; label: string; placeholder: string }[] = [
  { kind: 'zoom', label: 'Zoom', placeholder: 'https://zoom.us/j/…' },
  { kind: 'meet', label: 'Meet', placeholder: 'https://meet.google.com/…' },
  { kind: 'address', label: 'Address', placeholder: '12 Admiralty Way, Lekki, Lagos' },
  { kind: 'link', label: 'Link', placeholder: 'https://…' },
]

/** Events without an end time are treated as an hour long. */
export const DEFAULT_DURATION_MINUTES = 60

function parseHttpUrl(value: string): URL | null {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null
  } catch {
    return null
  }
}

/** Work out what a stored location string is. Anything that isn't a web link is an address. */
export function classifyLocation(location: string | null | undefined): EventLocation | null {
  const value = location?.trim()
  if (!value) return null

  const url = parseHttpUrl(value)
  if (!url) {
    return {
      kind: 'address',
      href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(value)}`,
      label: value,
    }
  }

  const host = url.hostname.toLowerCase()
  const kind: LocationKind =
    host === 'zoom.us' || host.endsWith('.zoom.us')
      ? 'zoom'
      : host === 'meet.google.com'
        ? 'meet'
        : 'link'
  return { kind, href: url.toString(), label: value }
}

/** "10pm", "10:30pm" — Skool's compact clock style. */
export function shortTime(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(date)
  const hour = parts.find((p) => p.type === 'hour')?.value ?? ''
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00'
  const period = (parts.find((p) => p.type === 'dayPeriod')?.value ?? '').toLowerCase()
  return minute === '00' ? `${hour}${period}` : `${hour}:${minute}${period}`
}

function ordinal(day: number): string {
  const rem100 = day % 100
  if (rem100 >= 11 && rem100 <= 13) return `${day}th`
  const suffix = { 1: 'st', 2: 'nd', 3: 'rd' }[day % 10] ?? 'th'
  return `${day}${suffix}`
}

/** The end time, or an hour after the start when it is missing or not after the start (older events allowed that). */
function endOf(start: Date, end: Date | null): Date {
  if (end && end.getTime() > start.getTime()) return end
  return new Date(start.getTime() + DEFAULT_DURATION_MINUTES * 60_000)
}

/** "Wednesday, September 23rd @ 12am - 1am" */
export function formatEventRangeLong(start: Date, end: Date | null, timeZone: string): string {
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'long', month: 'long', day: 'numeric' })
  const parts = fmt.formatToParts(start)
  const weekday = parts.find((p) => p.type === 'weekday')?.value
  const month = parts.find((p) => p.type === 'month')?.value
  const day = Number(parts.find((p) => p.type === 'day')?.value)
  return `${weekday}, ${month} ${ordinal(day)} @ ${shortTime(start, timeZone)} - ${endLabel(start, end, timeZone)}`
}

/** "1am", or "Sep 22, 8:57am" when the event runs past midnight into another day. */
function endLabel(start: Date, end: Date | null, timeZone: string): string {
  const finish = endOf(start, end)
  const dayOf = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone, dateStyle: 'short' }).format(d)
  // Ending exactly at midnight still reads as the same evening ("11pm - 12am").
  const sameDay = dayOf(start) === dayOf(new Date(finish.getTime() - 1))
  if (sameDay) return shortTime(finish, timeZone)
  const date = new Intl.DateTimeFormat('en-US', { timeZone, month: 'short', day: 'numeric' }).format(finish)
  return `${date}, ${shortTime(finish, timeZone)}`
}

/** "Wed, Sep 23 @ 12am - 1am" */
export function formatEventRangeShort(start: Date, end: Date | null, timeZone: string): string {
  const day = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short', month: 'short', day: 'numeric' }).format(start)
  return `${day} @ ${shortTime(start, timeZone)} - ${endLabel(start, end, timeZone)}`
}

/** "Africa/Lagos" → "Lagos", "America/New_York" → "New York". */
export function timeZoneCity(timeZone: string): string {
  return (timeZone.split('/').pop() ?? timeZone).replace(/_/g, ' ')
}

/**
 * The UTC instant for a wall-clock date and time in `timeZone`
 * (e.g. 2026-09-23 + 20:00 in Africa/Lagos → 19:00Z).
 */
export function zonedTimeToUtc(day: string, time: string, timeZone: string): Date {
  const [y, mo, d] = day.split('-').map(Number)
  const [h, mi] = time.split(':').map(Number)
  const asUtc = Date.UTC(y, mo - 1, d, h, mi)
  // Two passes settle the offset correctly around daylight-saving changes.
  let guess = asUtc - offsetMs(new Date(asUtc), timeZone)
  guess = asUtc - offsetMs(new Date(guess), timeZone)
  return new Date(guess)
}

/** How far `timeZone` is ahead of UTC at `date`, in ms. */
function offsetMs(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  const wall = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'))
  return wall - Math.floor(date.getTime() / 1000) * 1000
}

/** Wall-clock 'YYYY-MM-DD' and 'HH:mm' for an instant in `timeZone` (to prefill the edit form). */
export function utcToZonedParts(date: Date, timeZone: string): { day: string; time: string } {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
  const time = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date)
  return { day, time }
}

export type CalendarEventInput = {
  id: string
  title: string
  description: string | null
  location: string | null
  start: Date
  end: Date | null
  /** Link back to the event page, added to the description. */
  url?: string
}

/** 20260923T230000Z */
function icsStamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

function detailsWithLink(ev: CalendarEventInput): string {
  return [ev.description, ev.url].filter(Boolean).join('\n\n')
}

export function googleCalendarUrl(ev: CalendarEventInput): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: ev.title,
    dates: `${icsStamp(ev.start)}/${icsStamp(endOf(ev.start, ev.end))}`,
    details: detailsWithLink(ev),
    location: ev.location ?? '',
  })
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

export function outlookCalendarUrl(ev: CalendarEventInput): string {
  const params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: ev.title,
    startdt: ev.start.toISOString(),
    enddt: endOf(ev.start, ev.end).toISOString(),
    body: detailsWithLink(ev),
    location: ev.location ?? '',
  })
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`
}

function icsEscape(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** An .ics file body that Apple Calendar, Outlook desktop and others can import. */
export function buildIcs(ev: CalendarEventInput, now: Date = new Date()): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Flag Skool//Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${ev.id}@flagskool.com`,
    `DTSTAMP:${icsStamp(now)}`,
    `DTSTART:${icsStamp(ev.start)}`,
    `DTEND:${icsStamp(endOf(ev.start, ev.end))}`,
    `SUMMARY:${icsEscape(ev.title)}`,
  ]
  const details = detailsWithLink(ev)
  if (details) lines.push(`DESCRIPTION:${icsEscape(details)}`)
  if (ev.location) lines.push(`LOCATION:${icsEscape(ev.location)}`)
  if (ev.url) lines.push(`URL:${ev.url}`)
  lines.push('END:VEVENT', 'END:VCALENDAR')
  return lines.join('\r\n') + '\r\n'
}

/** Short text for list cards: "Zoom", "Google Meet", the link's site, or the address. */
export function locationDisplayName(loc: EventLocation): string {
  if (loc.kind === 'zoom') return 'Zoom'
  if (loc.kind === 'meet') return 'Google Meet'
  if (loc.kind === 'link') return new URL(loc.href).hostname.replace(/^www\./, '')
  return loc.label
}
