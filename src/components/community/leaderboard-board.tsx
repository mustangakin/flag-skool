import Link from 'next/link'
import { Avatar } from '@/components/ui/avatar'
import type { LeaderboardEntry } from '@/actions/leaderboard'

/** Rank as a figure: the podium (1–3) is filled in ink, the rest are plain numbers. No medal emoji. */
function RankBadge({ rank }: { rank: number }) {
  const isPodium = rank <= 3
  return (
    <span
      aria-label={`Rank ${rank}`}
      className={`grid size-6 shrink-0 place-items-center rounded-full text-caption font-semibold tabular-nums ${
        isPodium ? 'bg-fg text-bg' : 'text-fg-subtle'
      }`}
    >
      {rank}
    </span>
  )
}

/** A ranked leaderboard list (7-day / 30-day / all-time). */
export function LeaderboardBoard({ title, entries }: { title: string; entries: LeaderboardEntry[] }) {
  return (
    <section className="rounded-card border border-border bg-surface">
      <h3 className="border-b border-border px-4 py-3 text-title-sm font-semibold text-fg">{title}</h3>
      {entries.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-fg-muted">
          Points show up here as members post, comment and finish lessons.
        </p>
      ) : (
        <ol className="py-1.5">
          {entries.map((entry) => (
            <li key={entry.userId} className="flex min-h-12 items-center gap-3 px-4">
              <RankBadge rank={entry.rank} />
              <Avatar src={entry.avatarUrl} name={entry.name} size="sm" />
              <Link
                href={`/u/${entry.handle ?? entry.userId}`}
                className="min-w-0 flex-1 truncate text-sm font-medium text-fg hover:underline"
              >
                {entry.name}
              </Link>
              <span className="shrink-0 text-sm font-semibold text-fg tabular-nums">
                +{entry.score.toLocaleString()}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
