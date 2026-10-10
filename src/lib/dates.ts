/**
 * Timezone-aware date helpers. All timestamps are stored UTC; these render and
 * bucket them in a member's timezone (an event at 23:30 Lagos is a different
 * calendar day than in UTC, so day-bucketing must happen in the user's zone).
 */

/** 'YYYY-MM-DD' for a date as seen in the given IANA timezone. */
export function dayKeyInTz(date: Date, timeZone: string): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

/** Compact time like "5:00 PM" in the given timezone. */
export function formatTimeInTz(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit' }).format(date)
}

/** e.g. "Wed, Jul 22 · 5:00 PM" */
export function formatEventWhen(date: Date, timeZone: string): string {
  const day = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date)
  return `${day} · ${formatTimeInTz(date, timeZone)}`
}

/** WhatsApp-style chat date divider: "Today" / "Yesterday" / "Wednesday, July 22[, 2025]". */
export function formatDayDivider(date: Date, timeZone: string): string {
  const key = dayKeyInTz(date, timeZone)
  const now = new Date()
  if (key === dayKeyInTz(now, timeZone)) return 'Today'

  const yesterday = new Date(now)
  yesterday.setUTCDate(yesterday.getUTCDate() - 1)
  if (key === dayKeyInTz(yesterday, timeZone)) return 'Yesterday'

  const sameYear = key.slice(0, 4) === dayKeyInTz(now, timeZone).slice(0, 4)
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
  }).format(date)
}

export type CalendarCell = { key: string; date: Date; dayOfMonth: number; inMonth: boolean }

/**
 * Build a Monday-first month grid (6 weeks × 7 days) covering `month` (0-indexed)
 * of `year`. Dates are UTC-midnight anchors used only for labeling/day keys.
 */
export function monthGrid(year: number, month: number): CalendarCell[] {
  const first = new Date(Date.UTC(year, month, 1))
  // JS: 0=Sun..6=Sat. Convert to Monday-first offset.
  const firstDow = (first.getUTCDay() + 6) % 7
  const start = new Date(first)
  start.setUTCDate(first.getUTCDate() - firstDow)

  const cells: CalendarCell[] = []
  for (let i = 0; i < 42; i++) {
    const d = new Date(start)
    d.setUTCDate(start.getUTCDate() + i)
    cells.push({
      key: dayKeyUtc(d),
      date: d,
      dayOfMonth: d.getUTCDate(),
      inMonth: d.getUTCMonth() === month,
    })
  }
  return cells
}

/** 'YYYY-MM-DD' from a UTC-anchored calendar cell date. */
export function dayKeyUtc(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

export const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
