import type { Metadata } from 'next'
import { getViewerProfile, getCommunityBySlug } from '@/lib/community'
import { getLeaderboard, getLevelDistribution } from '@/actions/leaderboard'
import { Avatar } from '@/components/ui/avatar'
import { Lock } from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { Stat } from '@/components/ui/stat'
import { ProgressRing } from '@/components/ui/progress-ring'
import { LeaderboardBoard } from '@/components/community/leaderboard-board'
import { PointsGuide } from '@/components/community/points-guide'
import { getLevelLockedCourses } from '@/lib/classroom'
import { levelGuide, levelName, levelProgress, pointsToNextLevel } from '@/lib/gamification'

export const metadata: Metadata = { title: 'Leaderboards' }

export default async function LeaderboardsPage({
  params,
}: {
  params: Promise<{ communitySlug: string }>
}) {
  const { communitySlug } = await params
  const [viewer, community] = await Promise.all([
    getViewerProfile(),
    getCommunityBySlug(communitySlug),
  ])
  if (!viewer || !community) return null

  const chatUnlockLevel = community.chat_unlock_level
  const [weekly, monthly, allTime, distribution, levelCourses] = await Promise.all([
    getLeaderboard('7d', community.id),
    getLeaderboard('30d', community.id),
    getLeaderboard('all', community.id),
    getLevelDistribution(community.id),
    getLevelLockedCourses(community.id),
  ])

  const toNext = pointsToNextLevel(viewer.points)

  return (
    <div className="space-y-8">
      <PageHeader title="Leaderboards" description="Points come from likes on your posts and comments." />

      <section aria-label="Your level" className="rounded-card border border-border bg-surface">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-5 p-5 sm:p-6">
          <div className="flex min-w-0 items-center gap-4">
            <ProgressRing progress={levelProgress(viewer.points)} size={88}>
              <Avatar src={viewer.avatarUrl} name={viewer.name} size="lg" />
            </ProgressRing>
            <div className="min-w-0">
              <p className="truncate text-sm text-fg-muted">{viewer.name}</p>
              <p className="font-display text-title-md text-fg">
                Level {viewer.level} · {levelName(viewer.level)}
              </p>
            </div>
          </div>
          <div className="flex gap-8 sm:ml-auto">
            <Stat size="sm" value={viewer.points.toLocaleString()} label="Points" />
            <Stat
              size="sm"
              value={toNext > 0 ? toNext.toLocaleString() : '—'}
              label={toNext > 0 ? 'To next level' : 'Max level'}
            />
          </div>
        </div>

        {/* gap-px over bg-border draws the hairline grid; 9 levels fill 3 or 9 columns exactly. */}
        <ol className="grid grid-cols-3 gap-px overflow-hidden rounded-b-card border-t border-border bg-border lg:grid-cols-9">
          {distribution.map((d) => {
            const achieved = viewer.level >= d.level
            return (
              <li
                key={d.level}
                className="min-w-0 bg-surface px-3 py-3"
              >
                <p className="flex items-center gap-1 text-caption text-fg-subtle">
                  {!achieved && <Lock size={12} aria-hidden />}
                  <span className="tabular-nums">Level {d.level}</span>
                  {!achieved && <span className="sr-only">(locked)</span>}
                </p>
                <p className={`mt-0.5 truncate text-sm ${achieved ? 'font-semibold text-fg' : 'text-fg-muted'}`}>
                  {levelName(d.level)}
                </p>
                <p className="mt-1 text-caption text-fg-subtle tabular-nums">
                  {d.pct}%<span className="hidden sm:inline"> of members</span>
                </p>
                {d.level === chatUnlockLevel && <p className="mt-0.5 text-caption text-link">Unlocks chat</p>}
              </li>
            )
          })}
        </ol>
      </section>

      <PointsGuide rows={levelGuide({ chatUnlockLevel, levelCourses })} viewerLevel={viewer.level} />

      <div className="grid gap-4 lg:grid-cols-3">
        <LeaderboardBoard title="Leaderboard (7-day)" entries={weekly} />
        <LeaderboardBoard title="Leaderboard (30-day)" entries={monthly} />
        <LeaderboardBoard title="Leaderboard (all-time)" entries={allTime} />
      </div>
    </div>
  )
}
