/**
 * Builds a GitHub-style contribution calendar: 53 Sunday-first week columns,
 * the last one holding today, with month labels and 0–4 shade levels.
 * Day keys are 'YYYY-MM-DD' already bucketed in the viewer's timezone.
 */

export const WEEKS = 53
const DAYS_PER_WEEK = 7
const LEVELS = 4
/** Month labels closer than this many weeks would overlap. */
const MIN_LABEL_GAP = 3

export type ActivityDay = { date: string; count: number; level: number }
export type ActivityGrid = {
  /** weeks[w][d]: d = 0 (Sunday) … 6 (Saturday); null = outside the year shown. */
  weeks: (ActivityDay | null)[][]
  months: { label: string; week: number }[]
  total: number
}

const MONTH = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' })
const LONG_DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

function parseKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

function toKey(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000)
}

function shade(count: number, max: number): number {
  if (count <= 0 || max <= 0) return 0
  return Math.min(LEVELS, Math.ceil((count / max) * LEVELS))
}

/** First day shown for a calendar ending today: the Sunday 52 weeks before this week's. */
export function activityGridStart(todayKey: string): string {
  const today = parseKey(todayKey)
  return toKey(addDays(today, -today.getUTCDay() - (WEEKS - 1) * DAYS_PER_WEEK))
}

export function buildActivityGrid(data: { date: string; count: number }[], todayKey: string): ActivityGrid {
  const startKey = activityGridStart(todayKey)
  const inRange = data.filter((d) => d.date >= startKey && d.date <= todayKey && d.count > 0)
  const counts = new Map(inRange.map((d) => [d.date, d.count]))
  const max = Math.max(0, ...inRange.map((d) => d.count))
  const start = parseKey(startKey)

  const weeks = Array.from({ length: WEEKS }, (_, w) =>
    Array.from({ length: DAYS_PER_WEEK }, (_, d) => {
      const date = toKey(addDays(start, w * DAYS_PER_WEEK + d))
      if (date > todayKey) return null
      const count = counts.get(date) ?? 0
      return { date, count, level: shade(count, max) }
    }),
  )

  const months: ActivityGrid['months'] = []
  let prevMonth = -1
  for (let w = 0; w < WEEKS; w++) {
    const firstDay = addDays(start, w * DAYS_PER_WEEK)
    const month = firstDay.getUTCMonth()
    if (month === prevMonth) continue
    prevMonth = month
    // The opening week is usually mid-month; label it only when the next month is far enough away.
    if (w === 0 && firstDay.getUTCDate() > 1) continue
    months.push({ label: MONTH.format(firstDay), week: w })
  }
  const spaced = months.filter((m, i) => i === 0 || m.week - months[i - 1].week >= MIN_LABEL_GAP)

  return { weeks, months: spaced, total: inRange.reduce((sum, d) => sum + d.count, 0) }
}

/** "3 contributions on Sep 21, 2026" — the per-day hover text. */
export function contributionLabel(count: number, dateKey: string): string {
  const day = LONG_DAY.format(parseKey(dateKey))
  if (count === 0) return `No contributions on ${day}`
  return `${count} ${count === 1 ? 'contribution' : 'contributions'} on ${day}`
}
