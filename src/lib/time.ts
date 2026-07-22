/**
 * Compact relative-time formatting used across the feed (Skool-style):
 * "now", "3m", "5h", "2d", then "Mon D" within the year, else "Mon 'YY".
 */
export function relativeTime(iso: string | Date, now: Date = new Date()): string {
  const then = typeof iso === 'string' ? new Date(iso) : iso
  const diffMs = now.getTime() - then.getTime()
  const sec = Math.floor(diffMs / 1000)

  if (sec < 45) return 'now'
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}m`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr}h`
  const day = Math.floor(hr / 24)
  if (day < 7) return `${day}d`

  const sameYear = then.getFullYear() === now.getFullYear()
  const month = then.toLocaleString('en-US', { month: 'short' })
  if (sameYear) return `${month} ${then.getDate()}`
  return `${month} '${String(then.getFullYear()).slice(2)}`
}

/** Compact future-relative time: "in 5 minutes", "in 3 hours", "in 2 days". */
export function relativeFuture(iso: string | Date, now: Date = new Date()): string {
  const then = typeof iso === 'string' ? new Date(iso) : iso
  const sec = Math.floor((then.getTime() - now.getTime()) / 1000)
  if (sec <= 0) return 'now'
  const min = Math.floor(sec / 60)
  if (min < 60) return `in ${min || 1} minute${min === 1 ? '' : 's'}`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `in ${hr} hour${hr === 1 ? '' : 's'}`
  const day = Math.floor(hr / 24)
  return `in ${day} day${day === 1 ? '' : 's'}`
}
