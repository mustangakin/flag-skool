const BASE_BACKOFF_MS = 30_000
const MAX_BACKOFF_MS = 15 * 60_000

/** When a failed job may run again: 30s, 60s, 120s... capped at 15 minutes. */
export function nextRunAfter(attempts: number, now: Date = new Date()): Date {
  const delay = Math.min(BASE_BACKOFF_MS * 2 ** Math.max(0, attempts - 1), MAX_BACKOFF_MS)
  return new Date(now.getTime() + delay)
}
