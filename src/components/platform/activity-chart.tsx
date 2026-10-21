/**
 * Daily active users as a single-series column chart (dataviz: magnitude over
 * time, one hue, no legend — the section title names it). Past days are ink;
 * today is the brand red, as DESIGN.md reserves red for "today". Thin columns
 * with 4px rounded tops anchored to a hairline baseline, 2px gaps, a hover
 * tooltip per column, and a visually hidden table for screen readers.
 */

type Day = { day: string; users: number }

function label(ymd: string, opts: Intl.DateTimeFormatOptions): string {
  // ymd is a Lagos calendar day; format it at noon UTC so no timezone shifts the date.
  return new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-NG', { timeZone: 'UTC', ...opts })
}

export function ActivityChart({ days }: { days: Day[] }) {
  const max = Math.max(1, ...days.map((d) => d.users))
  const total = days.reduce((s, d) => s + d.users, 0)
  const peak = days.reduce((best, d) => (d.users > best.users ? d : best), days[0])
  const lastIndex = days.length - 1

  return (
    <figure className="rounded-card border border-border bg-surface p-4 sm:p-5">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-fg">Daily active people</span>
        <span className="text-caption text-fg-subtle">
          Last 14 days · peak <span className="tabular-nums text-fg-muted">{peak?.users ?? 0}</span>
        </span>
      </figcaption>

      {total === 0 ? (
        <p className="mt-6 py-10 text-center text-sm text-fg-subtle">
          No daily activity recorded yet. Tracking started with this release, so the chart fills in as people visit.
        </p>
      ) : (
        <>
          <div className="relative mt-5">
            {/* Recessive max gridline + label. */}
            <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-border" aria-hidden />
            <span className="pointer-events-none absolute -top-2 right-0 bg-surface pl-1 text-caption tabular-nums text-fg-subtle" aria-hidden>
              {max}
            </span>

            <div className="flex h-36 items-end gap-0.5 border-b border-border" aria-hidden>
              {days.map((d, i) => {
                const isToday = i === lastIndex
                const pct = (d.users / max) * 100
                return (
                  <div key={d.day} className="group relative flex h-full flex-1 items-end justify-center">
                    <div
                      className={`w-full max-w-7 rounded-t-xs transition-opacity duration-120 group-hover:opacity-80 ${
                        d.users === 0 ? 'bg-border' : isToday ? 'bg-accent' : 'bg-fg-muted'
                      }`}
                      style={{ height: d.users === 0 ? 2 : `max(${pct}%, 4px)` }}
                    />
                    {/* Tooltip: hit target is the whole column, bigger than the mark. */}
                    <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-fg px-2 py-1 text-caption text-bg opacity-0 shadow-pop transition-opacity duration-120 group-hover:opacity-100">
                      {label(d.day, { weekday: 'short', day: 'numeric', month: 'short' })} ·{' '}
                      <span className="font-semibold tabular-nums">{d.users}</span> {d.users === 1 ? 'person' : 'people'}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Selective axis labels: first, middle, today. */}
          <div className="mt-2 flex justify-between text-caption text-fg-subtle" aria-hidden>
            <span>{label(days[0].day, { day: 'numeric', month: 'short' })}</span>
            <span>{label(days[Math.floor(lastIndex / 2)].day, { day: 'numeric', month: 'short' })}</span>
            <span className="text-fg-muted">Today</span>
          </div>
        </>
      )}

      <table className="sr-only">
        <caption>Daily active people, last 14 days</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">People</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.day}>
              <td>{d.day}</td>
              <td>{d.users}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
