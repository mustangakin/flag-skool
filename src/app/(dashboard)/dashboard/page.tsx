import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getViewerProfile } from '@/lib/community'
import { getStudentDashboard, pickContinueCourse, type DashboardActivity, type DashboardCourse } from '@/lib/dashboard'
import { Avatar } from '@/components/ui/avatar'
import { ChevronRight, Compass, GraduationCap, Play } from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { EmptyState } from '@/components/ui/empty-state'
import { PlaceholderCover } from '@/components/ui/placeholder-cover'
import { buttonClasses } from '@/components/ui/button-classes'
import { CommunityIcon } from '@/components/community/community-icon'
import { TimeAgo } from '@/components/ui/time-ago'

export const metadata: Metadata = { title: 'Dashboard', robots: { index: false } }

function ProgressBar({ pct, label }: { pct: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-1 w-full overflow-hidden rounded-full bg-surface-3"
    >
      <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
    </div>
  )
}

function courseAction(course: DashboardCourse): string {
  if (course.totalLessons > 0 && course.completedLessons === course.totalLessons) return 'Review'
  return course.completedLessons > 0 ? 'Resume' : 'Start'
}

/** The first thing on the page: the one course to pick back up. */
function ContinueBlock({ course }: { course: DashboardCourse }) {
  const href = `/${course.communitySlug}/classroom/${course.slug}`
  return (
    <section aria-labelledby="continue-heading" className="overflow-hidden rounded-card border border-border bg-surface">
      <div className="grid sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="relative aspect-video bg-surface-2 sm:aspect-auto">
          {course.thumbnailUrl ? (
            <Image src={course.thumbnailUrl} alt="" fill priority className="object-cover" sizes="(min-width:640px) 40vw, 100vw" />
          ) : (
            <PlaceholderCover title={course.title} />
          )}
        </div>
        <div className="flex flex-col p-5 sm:p-6">
          <p id="continue-heading" className="eyebrow">Continue where you left off</p>
          <h2 className="mt-2 text-title-md font-semibold text-fg">{course.title}</h2>
          <p className="mt-1 text-sm text-fg-muted">{course.communityName}</p>
          <div className="mt-auto pt-6">
            <div className="mb-2 flex items-baseline justify-between text-caption text-fg-muted tabular-nums">
              <span>
                {course.completedLessons} of {course.totalLessons} lessons
              </span>
              <span className="font-semibold text-fg">{course.progressPct}%</span>
            </div>
            <ProgressBar pct={course.progressPct} label={`${course.title} progress`} />
            <Link href={href} className={`mt-5 w-full sm:w-auto ${buttonClasses()}`}>
              <Play size={16} fill="currentColor" strokeWidth={0} aria-hidden />
              {courseAction(course)} course
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}

function CourseRow({ course }: { course: DashboardCourse }) {
  return (
    <li>
      <Link
        href={`/${course.communitySlug}/classroom/${course.slug}`}
        className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-surface-2"
      >
        <span className="relative hidden aspect-video w-24 shrink-0 overflow-hidden rounded-md bg-surface-2 sm:block">
          {course.thumbnailUrl ? (
            <Image src={course.thumbnailUrl} alt="" fill className="object-cover" sizes="96px" />
          ) : (
            <PlaceholderCover title={course.title} className="p-2" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-fg">{course.title}</span>
          <span className="mt-0.5 block truncate text-caption text-fg-subtle">{course.communityName}</span>
          <span className="mt-2 flex items-center gap-2.5">
            <ProgressBar pct={course.progressPct} label={`${course.title} progress`} />
            <span className="shrink-0 text-caption text-fg-muted tabular-nums">
              {course.completedLessons}/{course.totalLessons}
            </span>
          </span>
        </span>
        <span className="hidden shrink-0 text-sm font-semibold text-fg sm:inline">{courseAction(course)}</span>
        <ChevronRight size={16} aria-hidden className="shrink-0 text-fg-subtle" />
      </Link>
    </li>
  )
}

function ActivityItem({ item }: { item: DashboardActivity }) {
  return (
    <li>
      <Link
        href={`/${item.communitySlug}/community/post/${item.postId}`}
        className="flex gap-3 px-4 py-3 transition-colors hover:bg-surface-2"
      >
        <Avatar src={item.authorAvatarUrl} name={item.authorName} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="text-caption text-fg-subtle">
            <span className="font-semibold text-fg-muted">{item.authorName}</span> in {item.communityName} ·{' '}
            <TimeAgo iso={item.createdAt} />
          </p>
          {item.title && <p className="mt-0.5 truncate text-sm font-semibold text-fg">{item.title}</p>}
          <p className="mt-0.5 line-clamp-2 text-sm text-fg-muted">{item.excerpt}</p>
          {item.commentCount > 0 && (
            <p className="mt-1 text-caption text-fg-subtle tabular-nums">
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
      <div className="mx-auto max-w-lg rounded-card border border-dashed border-border-strong">
        <EmptyState
          icon={Compass}
          title={`Welcome, ${firstName}`}
          description="Join a community to see your courses and the latest posts here."
          action={
            <Link href="/discover" className={buttonClasses()}>
              Discover communities
            </Link>
          }
        />
      </div>
    )
  }

  const continueCourse = pickContinueCourse(courses)
  const otherCourses = courses.filter((c) => c.id !== continueCourse?.id)
  const lessonsDone = courses.reduce((sum, c) => sum + c.completedLessons, 0)
  const inProgress = courses.filter((c) => c.completedLessons > 0 && c.completedLessons < c.totalLessons).length

  return (
    <div className="space-y-8">
      <PageHeader title={`Hi ${firstName}`} description="Your courses and what's new in your communities." />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-8">
          {continueCourse ? (
            <ContinueBlock course={continueCourse} />
          ) : (
            <div className="rounded-card border border-dashed border-border-strong">
              <EmptyState
                icon={GraduationCap}
                title={courses.length > 0 ? "You've finished everything you started" : 'No courses started yet'}
                description="Open a classroom and pick your next course."
                action={
                  <Link href={`/${communities[0].slug}/classroom`} className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
                    Open {communities[0].name}&rsquo;s classroom
                  </Link>
                }
              />
            </div>
          )}

          {otherCourses.length > 0 && (
            <section aria-labelledby="courses-heading">
              <h2 id="courses-heading" className="mb-3 text-title-sm font-semibold text-fg">
                Your other courses
              </h2>
              <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
                {otherCourses.map((course) => (
                  <CourseRow key={course.id} course={course} />
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="activity-heading">
            <h2 id="activity-heading" className="mb-3 text-title-sm font-semibold text-fg">
              New in your communities
            </h2>
            {activity.length > 0 ? (
              <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
                {activity.map((item) => (
                  <ActivityItem key={item.postId} item={item} />
                ))}
              </ul>
            ) : (
              <p className="rounded-card border border-dashed border-border-strong px-4 py-8 text-center text-sm text-fg-muted">
                Posts from your communities will show up here.
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <dl className="grid grid-cols-3 divide-x divide-border rounded-card border border-border bg-surface py-4 lg:grid-cols-1 lg:divide-x-0 lg:divide-y lg:py-0">
            {[
              { label: 'In progress', value: inProgress },
              { label: 'Lessons done', value: lessonsDone },
              { label: 'Communities', value: communities.length },
            ].map((stat) => (
              <div key={stat.label} className="px-4 text-center lg:flex lg:items-baseline lg:justify-between lg:py-4 lg:text-left">
                <dt className="order-2 mt-1 text-caption text-fg-muted lg:order-1 lg:mt-0 lg:text-sm">{stat.label}</dt>
                <dd className="stat order-1 text-title-md text-fg lg:order-2">{stat.value}</dd>
              </div>
            ))}
          </dl>

          <section aria-labelledby="communities-heading">
            <h2 id="communities-heading" className="mb-3 text-title-sm font-semibold text-fg">
              Your communities
            </h2>
            <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
              {communities.map((c) => (
                <li key={c.id}>
                  <Link href={`/${c.slug}/community`} className="flex min-h-14 items-center gap-3 px-4 transition-colors hover:bg-surface-2">
                    <CommunityIcon name={c.name} iconPath={c.iconPath} size={32} />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">{c.name}</span>
                    <ChevronRight size={16} aria-hidden className="shrink-0 text-fg-subtle" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}
