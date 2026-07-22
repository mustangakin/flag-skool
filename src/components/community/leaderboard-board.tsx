import Link from 'next/link'
import { Avatar } from '@/components/ui/avatar'
import type { LeaderboardEntry } from '@/actions/leaderboard'

const MEDALS: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' }

/** A ranked leaderboard list (7-day / 30-day / all-time). */
export function LeaderboardBoard({ title, entries }: { title: string; entries: LeaderboardEntry[] }) {
  return (
    <div className="rounded-card border border-border bg-surface p-4">
      <h3 className="mb-3 text-sm font-semibold text-fg">{title}</h3>
      {entries.length === 0 ? (
        <p className="py-4 text-center text-sm text-fg-subtle">No activity yet.</p>
      ) : (
        <ol className="space-y-2">
          {entries.map((entry) => {
            const nameEl = entry.handle ? (
              <Link href={`/u/${entry.handle}`} className="truncate font-medium text-fg hover:underline">
                {entry.name}
              </Link>
            ) : (
              <span className="truncate font-medium text-fg">{entry.name}</span>
            )
            return (
              <li key={entry.userId} className="flex items-center gap-3">
                <span className="w-6 shrink-0 text-center text-sm text-fg-subtle">
                  {MEDALS[entry.rank] ?? entry.rank}
                </span>
                <Avatar src={entry.avatarUrl} name={entry.name} size="sm" />
                <div className="min-w-0 flex-1">{nameEl}</div>
                <span className="shrink-0 text-sm font-semibold text-link">
                  +{entry.score.toLocaleString()}
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
