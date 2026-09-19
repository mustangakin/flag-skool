import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getViewerProfile } from '@/lib/community'
import { getStudentDashboard, type DashboardActivity, type DashboardCourse } from '@/lib/dashboard'
import { Avatar } from '@/components/ui/avatar'
import { Card } from '@/components/ui/card'
import { TimeAgo } from '@/components/ui/time-ago'

export const metadata: Metadata = { title: 'Dashboard', robots: { index: false } }

function CourseProgressCard({ course }: { course: DashboardCourse }) {
  const done = course.totalLessons > 0 && course.completedLessons === course.totalLessons
  return (
    <Link
      href={`/${course.communitySlug}/classroom/${course.slug}`}
      className="group flex overflow-hidden rounded-card border border-border bg-surface shadow-card transition-shadow duration-150 hover:shadow-pop focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <div className="relative w-28 shrink-0 bg-surface-2 sm:w-36">
        {course.thumbnailUrl ? (
          <Image src={course.thumbnailUrl} alt="" fill className="object-cover" sizes="144px" />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-accent/25 to-surface-2">
            <span className="text-2xl">🎓</span>
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col p-4">
        <p className="truncate text-xs font-semibold uppercase tracking-wide text-fg-subtle">{course.communityName}</p>
        <h3 className="mt-0.5 line-clamp-2 font-bold leading-snug text-fg">{course.title}</h3>
        <div className="mt-auto flex items-center gap-2 pt-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-accent" style={{ width: `${course.progressPct}%` }} />
          </div>
          <span className="shrink-0 text-xs font-semibold text-fg-muted">
            {course.completedLessons}/{course.totalLessons}
          </span>
        </div>
        <p className="mt-2 text-sm font-semibold text-link group-hover:underline">
          {done ? 'Review course' : course.completedLessons > 0 ? 'Continue' : 'Start'} →
        </p>
      </div>
    </Link>
  )
}

function ActivityItem({ item }: { item: DashboardActivity }) {
  return (
    <li>
      <Link
        href={`/${item.communitySlug}/community/post/${item.postId}`}
        className="flex gap-3 rounded-lg p-3 transition-colors hover:bg-surface-2"
      >
        <Avatar src={item.authorAvatarUrl} name={item.authorName} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-fg-subtle">
            <span className="font-semibold text-fg-muted">{item.authorName}</span> in {item.communityName} ·{' '}
            <TimeAgo iso={item.createdAt} />
          </p>
          {item.title && <p className="mt-0.5 truncate text-sm font-semibold text-fg">{item.title}</p>}
          <p className="mt-0.5 line-clamp-2 text-sm text-fg-muted">{item.excerpt}</p>
          {item.commentCount > 0 && (
            <p className="mt-1 text-xs text-fg-subtle">
              {item.commentCount} {item.commentCount === 1 ? 'comment' : 'comments'}
            </p>
          )}
        </div>
      </Link>
    </li>
  )
}

export default async function DashboardPage() {
  const viewer = await getViewerProfile()
  if (!viewer) redirect('/login?redirectTo=/dashboard')

  const { communities, courses, activity } = await getStudentDashboard(viewer.id)
  const firstName = viewer.name.split(' ')[0] || 'there'

  if (communities.length === 0) {
    return (
      <div className="mx-auto max-w-lg py-12 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-fg">Welcome, {firstName}</h1>
        <p className="mt-2 text-fg-muted">
          You haven&apos;t joined a community yet. Join one to see your courses and the latest posts here.
        </p>
        <Link
          href="/discover"
          className="mt-6 inline-flex h-11 items-center rounded-xl bg-accent px-6 text-sm font-bold text-accent-fg shadow-pop"
        >
          Discover communities
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-10">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight text-fg">Welcome back, {firstName}</h1>
        <p className="mt-1.5 text-fg-muted">Pick up where you left off.</p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <section aria-labelledby="courses-heading" className="min-w-0">
          <h2 id="courses-heading" className="mb-4 text-lg font-bold text-fg">
            Your courses
          </h2>
          {courses.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {courses.map((course) => (
                <CourseProgressCard key={course.id} course={course} />
              ))}
            </div>
          ) : (
            <Card className="p-8 text-center">
              <p className="font-semibold text-fg">No courses started yet</p>
              <p className="mt-1 text-sm text-fg-muted">Open a classroom and start your first lesson.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {communities.slice(0, 4).map((c) => (
                  <Link
                    key={c.id}
                    href={`/${c.slug}/classroom`}
                    className="rounded-pill border border-border-strong px-3 py-1 text-sm font-semibold text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
                  >
                    {c.name}
                  </Link>
                ))}
              </div>
            </Card>
          )}
        </section>

        <section aria-labelledby="activity-heading" className="min-w-0">
          <h2 id="activity-heading" className="mb-4 text-lg font-bold text-fg">
            Recent activity
          </h2>
          <Card className="p-2">
            {activity.length > 0 ? (
              <ul className="divide-y divide-border">
                {activity.map((item) => (
                  <ActivityItem key={item.postId} item={item} />
                ))}
              </ul>
            ) : (
              <p className="p-6 text-center text-sm text-fg-muted">No posts in your communities yet.</p>
            )}
          </Card>
          <div className="mt-3 flex flex-wrap gap-2">
            {communities.map((c) => (
              <Link
                key={c.id}
                href={`/${c.slug}/community`}
                className="text-sm font-semibold text-link hover:underline"
              >
                {c.name} →
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
