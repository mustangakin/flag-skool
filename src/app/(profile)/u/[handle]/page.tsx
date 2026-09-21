import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getProfileByHandle, getActivityHeatmap } from '@/actions/profiles'
import { getProfileDetail } from '@/lib/profile-detail'
import { getViewerProfile } from '@/lib/community'
import { Avatar } from '@/components/ui/avatar'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { FollowButton } from '@/components/community/follow-button'
import { ActivityHeatmap } from '@/components/community/activity-heatmap'
import { ProfileCommunities } from '@/components/profile/profile-communities'
import { ProfileActivity } from '@/components/profile/profile-activity'
import { levelName, levelProgress, pointsToNextLevel, MAX_LEVEL } from '@/lib/gamification'
import { relativeTime } from '@/lib/time'
import { dayKeyInTz } from '@/lib/dates'

type Props = { params: Promise<{ handle: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle } = await params
  return { title: `@${handle} — Flag Skool` }
}

function StatCell({ value, label }: { value: number; label: string }) {
  return (
    <div className="text-center">
      <p className="text-lg font-bold text-fg">{value.toLocaleString()}</p>
      <p className="text-xs text-fg-subtle">{label}</p>
    </div>
  )
}

const SOCIAL_LABELS: { key: keyof NonNullable<Awaited<ReturnType<typeof getProfileByHandle>>>['socials']; label: string }[] = [
  { key: 'website', label: 'Website' },
  { key: 'twitter', label: 'X' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'youtube', label: 'YouTube' },
  { key: 'linkedin', label: 'LinkedIn' },
]

export default async function ProfilePage({ params }: Props) {
  const { handle } = await params
  const profile = await getProfileByHandle(handle)
  if (!profile) notFound()

  const viewer = await getViewerProfile()
  const timeZone = viewer?.timezone ?? 'UTC'
  const [heatmap, detail] = await Promise.all([
    getActivityHeatmap(profile.id, timeZone),
    getProfileDetail(profile.id, viewer?.id ?? profile.id),
  ])

  const socials = SOCIAL_LABELS.filter((s) => profile.socials[s.key])
  const toNextLevel = pointsToNextLevel(profile.points)

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-6 lg:order-1">
        <Card className="p-5">
          <ActivityHeatmap data={heatmap} todayKey={dayKeyInTz(new Date(), timeZone)} />
        </Card>

        <ProfileCommunities
          communities={detail.communities}
          inCommonCount={detail.inCommonCount}
          isSelf={profile.isSelf}
        />

        <ProfileActivity posts={detail.recentPosts} isSelf={profile.isSelf} />
      </div>

      <aside className="lg:order-2">
        <Card className="p-6 text-center">
          <div className="flex justify-center">
            <Avatar src={profile.avatarUrl} name={profile.name} size="xl" level={profile.level} />
          </div>
          <h1 className="mt-4 text-xl font-bold text-fg">{profile.name}</h1>
          {profile.handle && <p className="text-sm text-fg-subtle">@{profile.handle}</p>}
          <p className="mt-1 text-sm font-medium text-link">
            Level {profile.level} — {levelName(profile.level)}
          </p>

          {profile.level < MAX_LEVEL && (
            <div className="mt-3">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${levelProgress(profile.points)}%` }}
                  role="progressbar"
                  aria-valuenow={levelProgress(profile.points)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Progress to level ${profile.level + 1}`}
                />
              </div>
              <p className="mt-1.5 text-xs text-fg-subtle">
                {toNextLevel} more {toNextLevel === 1 ? 'point' : 'points'} to level{' '}
                {profile.level + 1}
              </p>
            </div>
          )}

          {profile.bio && <p className="mt-3 text-sm text-fg-muted">{profile.bio}</p>}

          <div className="mt-4 flex items-center justify-center gap-2 text-sm">
            <span className={`inline-block size-2 rounded-full ${profile.online ? 'bg-online' : 'bg-fg-subtle/40'}`} />
            <span className="text-fg-muted">
              {profile.online
                ? 'Online now'
                : profile.lastSeenAt
                  ? `Last active ${relativeTime(profile.lastSeenAt)}`
                  : 'Offline'}
            </span>
          </div>
          {profile.joinedAt && (
            <p className="mt-1 text-xs text-fg-subtle">Joined {relativeTime(profile.joinedAt)}</p>
          )}
          {profile.location && <p className="mt-1 text-xs text-fg-subtle">📍 {profile.location}</p>}

          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border py-3">
            <StatCell value={profile.points} label="Points" />
            <StatCell value={profile.followerCount} label="Followers" />
            <StatCell value={profile.followingCount} label="Following" />
          </div>
          <div className="grid grid-cols-3 gap-2 border-b border-border pb-3">
            <StatCell value={detail.postCount} label="Posts" />
            <StatCell value={detail.commentCount} label="Comments" />
            <StatCell value={detail.communities.length} label="Groups" />
          </div>

          <div className="mt-4">
            {profile.isSelf ? (
              <Link href="/settings/profile">
                <Button variant="secondary" size="sm" className="w-full">Edit profile</Button>
              </Link>
            ) : (
              <FollowButton followeeId={profile.id} initialFollowing={profile.isFollowedByViewer} />
            )}
          </div>

          {socials.length > 0 && (
            <div className="mt-4 flex flex-wrap justify-center gap-3 text-xs text-link">
              {socials.map((s) => (
                <a
                  key={s.key}
                  href={profile.socials[s.key] as string}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  {s.label}
                </a>
              ))}
            </div>
          )}
        </Card>
      </aside>
    </div>
  )
}
