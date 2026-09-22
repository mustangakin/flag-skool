import type { Metadata } from 'next'
import { getViewerProfile, getCommunityBySlug } from '@/lib/community'
import { getLeaderboard, getLevelDistribution } from '@/actions/leaderboard'
import { Avatar } from '@/components/ui/avatar'
import { Card } from '@/components/ui/card'
import { ProgressRing } from '@/components/ui/progress-ring'
import { LeaderboardBoard } from '@/components/community/leaderboard-board'
import { PointsGuide } from '@/components/community/points-guide'
import { getLevelLockedCourses } from '@/lib/classroom'
import { levelGuide, levelName, levelProgress, pointsToNextLevel } from '@/lib/gamification'

export const metadata: Metadata = { title: 'Leaderboards — Flag Skool' }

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
    <div className="space-y-6">
      <Card className="p-5 sm:p-6">
        <div className="grid gap-6 md:grid-cols-[auto_1fr]">
          <div className="flex items-center gap-4">
            <ProgressRing progress={levelProgress(viewer.points)} size={88}>
              <Avatar src={viewer.avatarUrl} name={viewer.name} size="lg" />
            </ProgressRing>
            <div>
              <p className="text-lg font-bold text-fg">{viewer.name}</p>
              <p className="text-sm font-medium text-link">
                Level {viewer.level} — {levelName(viewer.level)}
              </p>
              <p className="text-xs text-fg-subtle">
                {toNext > 0 ? `${toNext} point${toNext === 1 ? '' : 's'} to level up` : 'Max level reached'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {distribution.map((d) => {
              const achieved = viewer.level >= d.level
              return (
                <div
                  key={d.level}
                  className={`rounded-xl border p-3 ${achieved ? 'border-border bg-surface-2' : 'border-border'}`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`grid size-6 place-items-center rounded-full text-xs font-bold ${
                        achieved ? 'bg-accent text-accent-fg' : 'bg-surface-2 text-fg-subtle'
                      }`}
                    >
                      {achieved ? d.level : '🔒'}
                    </span>
                    <span className="text-sm font-semibold text-fg">{levelName(d.level)}</span>
                  </div>
                  <p className="mt-1 text-xs text-fg-subtle">{d.pct}% of members</p>
                  {d.level === chatUnlockLevel && (
                    <p className="mt-0.5 text-xs text-link">Unlocks chat</p>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </Card>

      <PointsGuide rows={levelGuide({ chatUnlockLevel, levelCourses })} viewerLevel={viewer.level} />

      <div className="grid gap-4 lg:grid-cols-3">
        <LeaderboardBoard title="Leaderboard (7-day)" entries={weekly} />
        <LeaderboardBoard title="Leaderboard (30-day)" entries={monthly} />
        <LeaderboardBoard title="Leaderboard (all-time)" entries={allTime} />
      </div>
    </div>
  )
}
