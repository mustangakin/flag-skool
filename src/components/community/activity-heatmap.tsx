import type { HeatmapCell } from '@/actions/profiles'

const WEEKS = 53
const DAYS = WEEKS * 7

function intensityClass(count: number): string {
  if (count <= 0) return 'bg-surface-2'
  if (count === 1) return 'bg-accent/30'
  if (count <= 3) return 'bg-accent/60'
  return 'bg-accent'
}

function isoDay(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}

/** GitHub-style contribution grid for the last 53 weeks. */
export function ActivityHeatmap({ data }: { data: HeatmapCell[] }) {
  const counts = new Map(data.map((d) => [d.date, d.count]))

  // Build day list ending today, aligned so columns are weeks.
  const today = new Date()
  const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()))
  // Move end to the end of its week (Sunday) so the last column is full-ish.
  const days: { key: string; count: number }[] = []
  const start = new Date(end)
  start.setUTCDate(end.getUTCDate() - (DAYS - 1))
  for (let i = 0; i < DAYS; i++) {
    const d = new Date(start)
    d.setUTCDate(start.getUTCDate() + i)
    const key = isoDay(d)
    days.push({ key, count: counts.get(key) ?? 0 })
  }

  const total = data.reduce((sum, d) => sum + d.count, 0)

  return (
    <div>
      <div
        className="grid grid-flow-col gap-1 overflow-x-auto"
        style={{ gridTemplateRows: 'repeat(7, minmax(0, 1fr))' }}
        role="img"
        aria-label={`${total} contributions in the last year`}
      >
        {days.map((day) => (
          <span
            key={day.key}
            title={`${day.count} on ${day.key}`}
            className={`size-2.5 rounded-sm ${intensityClass(day.count)}`}
          />
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-fg-subtle">
        <span>{total} contributions in the last year</span>
        <span className="flex items-center gap-1">
          Less
          <span className="size-2.5 rounded-sm bg-surface-2" />
          <span className="size-2.5 rounded-sm bg-accent/30" />
          <span className="size-2.5 rounded-sm bg-accent/60" />
          <span className="size-2.5 rounded-sm bg-accent" />
          More
        </span>
      </div>
    </div>
  )
}
