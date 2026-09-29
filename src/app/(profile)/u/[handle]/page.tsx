import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getProfileByHandle, getActivityHeatmap } from '@/actions/profiles'
import { getProfileDetail } from '@/lib/profile-detail'
import { getViewerProfile } from '@/lib/community'
import { Avatar } from '@/components/ui/avatar'
import { Card } from '@/components/ui/card'
import { CalendarDays, MapPin } from 'lucide-react'
import { buttonClasses } from '@/components/ui/button-classes'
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
  return { title: `@${handle}` }
}

function StatCell({ value, label }: { value: number; label: string }) {
  return (
    // dt must come first in the DOM; flex-col-reverse puts the figure on top.
    <div className="flex flex-col-reverse bg-surface px-2 py-3 text-center">
      <dt className="mt-0.5 text-caption text-fg-muted">{label}</dt>
      <dd className="stat text-title-md text-fg">{value.toLocaleString()}</dd>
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

      <aside className="order-first lg:order-2">
        <Card className="p-6 text-center">
          <div className="flex justify-center">
            <Avatar src={profile.avatarUrl} name={profile.name} size="xl" level={profile.level} />
          </div>
          <h1 className="mt-4 text-title-lg text-fg">{profile.name}</h1>
          {profile.handle && <p className="text-sm text-fg-subtle">@{profile.handle}</p>}
          <p className="mt-2 text-sm font-semibold text-fg">
            Level {profile.level} · {levelName(profile.level)}
          </p>

          {profile.level < MAX_LEVEL && (
            <div className="mt-3">
              <div className="h-1 w-full overflow-hidden rounded-full bg-surface-3">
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
              <p className="mt-1.5 text-caption text-fg-subtle">
                <span className="tabular-nums">{toNextLevel}</span> more {toNextLevel === 1 ? 'point' : 'points'} to level{' '}
                {profile.level + 1}
              </p>
            </div>
          )}

          {profile.bio && <p className="mt-4 text-sm text-fg-muted">{profile.bio}</p>}

          <div className="mt-4 flex items-center justify-center gap-2 text-sm">
            <span aria-hidden className={`inline-block size-2 rounded-full ${profile.online ? 'bg-online' : 'bg-fg-subtle/40'}`} />
            <span className="text-fg-muted">
              {profile.online
                ? 'Online now'
                : profile.lastSeenAt
                  ? `Last active ${relativeTime(profile.lastSeenAt)}`
                  : 'Offline'}
            </span>
          </div>
          {(profile.joinedAt || profile.location) && (
            <p className="mt-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-caption text-fg-subtle">
              {profile.joinedAt && (
                <span className="inline-flex items-center gap-1">
                  <CalendarDays size={12} aria-hidden />
                  Joined {relativeTime(profile.joinedAt)}
                </span>
              )}
              {profile.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin size={12} aria-hidden />
                  {profile.location}
                </span>
              )}
            </p>
          )}

          {/* One hairline grid (gap-px over bg-border) for all six counts. */}
          <dl className="mt-5 grid grid-cols-3 gap-px overflow-hidden rounded-card border border-border bg-border">
            <StatCell value={profile.points} label="Points" />
            <StatCell value={profile.followerCount} label="Followers" />
            <StatCell value={profile.followingCount} label="Following" />
            <StatCell value={detail.postCount} label="Posts" />
            <StatCell value={detail.commentCount} label="Comments" />
            <StatCell value={detail.communities.length} label="Groups" />
          </dl>

          <div className="mt-4">
            {profile.isSelf ? (
              <Link href="/settings/profile" className={`${buttonClasses({ variant: 'secondary' })} w-full`}>
                Edit profile
              </Link>
            ) : (
              <FollowButton followeeId={profile.id} initialFollowing={profile.isFollowedByViewer} />
            )}
          </div>

          {socials.length > 0 && (
            <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm">
              {socials.map((s) => (
                <a
                  key={s.key}
                  href={profile.socials[s.key] as string}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-fg-muted underline-offset-2 hover:text-fg hover:underline"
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
