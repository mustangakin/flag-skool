import type { HeatmapCell } from '@/actions/profiles'
import { buildActivityGrid, contributionLabel, WEEKS } from '@/lib/activity-grid'

const LEVEL_CLASS = ['bg-surface-2', 'bg-accent/25', 'bg-accent/50', 'bg-accent/75', 'bg-accent']
/** GitHub's hairline edge keeps empty squares distinct on a light card. */
const CELL_EDGE = 'outline outline-1 -outline-offset-1 outline-fg/[0.06]'
const DAY_LABELS = ['', 'Mon', '', 'Wed', '', 'Fri', '']

const GUTTER_PX = 24
const MIN_CELL_PX = 8
const GAP_PX = 2
/** Day-label gutter, then one column per week; cells stretch to fill but never shrink below the minimum. */
const COLUMNS = { gridTemplateColumns: `${GUTTER_PX}px repeat(${WEEKS}, minmax(${MIN_CELL_PX}px, 1fr))`, columnGap: GAP_PX }
const ROWS = { rowGap: GAP_PX }
/** Below this width the year no longer fits, so the calendar scrolls. */
const MIN_WIDTH = { minWidth: GUTTER_PX + WEEKS * (MIN_CELL_PX + GAP_PX) }

type Props = {
  data: HeatmapCell[]
  /** Today as 'YYYY-MM-DD' in the viewer's timezone. */
  todayKey: string
}

/** GitHub-style contribution calendar for the last year. */
export function ActivityHeatmap({ data, todayKey }: Props) {
  const { weeks, months, total } = buildActivityGrid(data, todayKey)

  return (
    <section aria-labelledby="activity-heading">
      <h2 id="activity-heading" className="mb-4 text-sm font-semibold text-fg">
        {total.toLocaleString()} {total === 1 ? 'contribution' : 'contributions'} in the last year
      </h2>

      {/* rtl keeps the scroll pinned to the latest weeks when a phone can't fit the year. */}
      <div dir="rtl" className="overflow-x-auto pb-1">
        <div dir="ltr" className="text-[11px] leading-none text-fg-subtle" style={MIN_WIDTH}>
          <div className="grid" style={COLUMNS} aria-hidden>
            {months.map((m) => (
              <span key={`${m.label}-${m.week}`} className="mb-1.5 whitespace-nowrap" style={{ gridColumn: m.week + 2, gridRow: 1 }}>
                {m.label}
              </span>
            ))}
          </div>

          <div className="grid" style={COLUMNS}>
            <div className="grid grid-rows-7" style={ROWS} aria-hidden>
              {DAY_LABELS.map((label, i) => (
                <span key={i} className="flex items-center">
                  {label}
                </span>
              ))}
            </div>
            {weeks.map((week, w) => (
              <div key={w} className="grid grid-rows-7" style={ROWS}>
                {week.map((day, d) =>
                  day ? (
                    <span
                      key={day.date}
                      title={contributionLabel(day.count, day.date)}
                      aria-label={contributionLabel(day.count, day.date)}
                      role="img"
                      className={`aspect-square rounded-[2px] ${CELL_EDGE} ${LEVEL_CLASS[day.level]}`}
                    />
                  ) : (
                    <span key={`blank-${d}`} className="aspect-square" />
                  ),
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-end gap-1 text-xs text-fg-subtle" aria-hidden>
        <span className="mr-1">Less</span>
        {LEVEL_CLASS.map((cls) => (
          <span key={cls} className={`size-2.5 rounded-[2px] ${CELL_EDGE} ${cls}`} />
        ))}
        <span className="ml-1">More</span>
      </div>
    </section>
  )
}
