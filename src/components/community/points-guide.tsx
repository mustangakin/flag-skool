import { ChevronDown } from 'lucide-react'
import type { LevelGuideRow } from '@/lib/gamification'

/**
 * "How points work" explainer on the Leaderboards page. A native <details> so it
 * opens without client JS and stays out of the way once a member knows the rules.
 */
export function PointsGuide({ rows, viewerLevel }: { rows: LevelGuideRow[]; viewerLevel: number }) {
  return (
    <details className="group rounded-card border border-border bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 min-h-12 px-4 text-sm font-semibold text-fg [&::-webkit-details-marker]:hidden">
        How do I earn points?
        <ChevronDown size={18} aria-hidden className="text-fg-subtle transition-transform group-open:rotate-180" />
      </summary>

      <div className="space-y-4 border-t border-border p-4 text-sm">
        <ul className="space-y-1.5 text-fg-muted">
          <li>
            You get <strong className="text-fg">1 point</strong> each time a member likes your post or comment.
          </li>
          <li>Liking your own posts doesn&apos;t earn points, and an unliked post takes its point back.</li>
          <li>Points add up to levels. Higher levels unlock chat and some courses.</li>
        </ul>

        <div className="overflow-hidden rounded-card border border-border">
          <table className="w-full text-left">
            <thead className="bg-surface-2 text-xs text-fg-subtle">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Level</th>
                <th scope="col" className="px-3 py-2 font-medium">Points</th>
                <th scope="col" className="px-3 py-2 font-medium">Unlocks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => {
                const isViewer = row.level === viewerLevel
                return (
                  <tr key={row.level} className={isViewer ? 'bg-accent-soft' : undefined}>
                    <td className="px-3 py-2 text-fg">
                      <span className="font-semibold tabular-nums">{row.level}</span> {row.name}
                      {isViewer && <span className="ml-1.5 text-xs font-medium text-link">You</span>}
                    </td>
                    <td className="px-3 py-2 tabular-nums text-fg-muted">{row.minPoints.toLocaleString()}</td>
                    <td className="px-3 py-2 text-fg-muted">
                      {row.unlocks.length > 0 ? row.unlocks.join(', ') : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </details>
  )
}
