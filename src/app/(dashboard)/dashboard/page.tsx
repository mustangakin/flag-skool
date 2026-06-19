import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/server'
import { getMyEnrollments } from '@/actions/enrollments'
import { prisma } from '@/lib/prisma'

export const metadata: Metadata = {
  title: 'My Courses — Flag School',
}

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', user!.id)
    .single()

  const firstName = profile?.full_name?.split(' ')[0] ?? 'there'
  const enrollments = await getMyEnrollments()

  const firstLessons = await Promise.all(
    enrollments.map(async (e) => {
      const lesson = await prisma.lesson.findFirst({
        where: { module: { course_id: e.course_id } },
        orderBy: [{ module: { sort_order: 'asc' } }, { sort_order: 'asc' }],
        select: { id: true },
      })
      return { courseId: e.course_id, lessonId: lesson?.id ?? null }
    }),
  )

  const firstLessonMap = Object.fromEntries(
    firstLessons.map(({ courseId, lessonId }) => [courseId, lessonId]),
  )

  const progressData = await Promise.all(
    enrollments.map(async (e) => {
      const [total, completed] = await Promise.all([
        prisma.lesson.count({ where: { module: { course_id: e.course_id } } }),
        prisma.lessonProgress.count({
          where: {
            user_id: user!.id,
            lesson: { module: { course_id: e.course_id } },
            completed: true,
          },
        }),
      ])
      return { courseId: e.course_id, total, completed }
    }),
  )
  const progressMap = Object.fromEntries(progressData.map((p) => [p.courseId, p]))

  return (
    <main>
      <header className="mb-10">
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Hey, {firstName} 👋
        </h1>
        <p className="mt-1.5 text-stone-400">Here are the courses you&apos;re enrolled in.</p>
      </header>

      {enrollments.length === 0 ? (
        <div className="rounded-2xl border border-stone-800 bg-stone-900 p-12 text-center">
          <p className="text-stone-500">You haven&apos;t enrolled in any courses yet.</p>
          <Link
            href="/courses"
            className="mt-4 inline-block text-sm font-medium text-amber-400 transition-colors hover:text-amber-300"
          >
            Browse courses →
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {enrollments.map((enrollment) => {
            const course = enrollment.course
            const firstLessonId = firstLessonMap[course.id]
            const href = firstLessonId
              ? `/learn/${course.slug}/${firstLessonId}`
              : `/courses/${course.slug}`

            return (
              <Link
                key={enrollment.id}
                href={href}
                className="group flex flex-col overflow-hidden rounded-2xl border border-stone-800 bg-stone-900 transition-colors hover:border-stone-700"
              >
                {/* Thumbnail */}
                <div className="relative aspect-video w-full overflow-hidden bg-stone-800">
                  {course.thumbnail_url ? (
                    <Image
                      src={course.thumbnail_url}
                      alt={course.title}
                      fill
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-gradient-to-br from-amber-400/20 to-stone-800">
                      <span className="text-3xl">🎓</span>
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="flex flex-1 flex-col p-4">
                  <h2 className="font-semibold leading-snug text-white group-hover:text-amber-400 transition-colors">
                    {course.title}
                  </h2>
                  {course.category && (
                    <p className="mt-1 text-xs text-stone-500">{course.category}</p>
                  )}

                  {/* Progress bar */}
                  {(() => {
                    const p = progressMap[course.id]
                    const pct = p && p.total > 0 ? Math.round((p.completed / p.total) * 100) : 0
                    return p ? (
                      <div className="mt-3 space-y-1">
                        <div className="flex justify-between text-xs text-stone-500">
                          <span>{p.completed} of {p.total} lessons</span>
                          <span>{pct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-stone-800">
                          <div
                            className="h-1.5 rounded-full bg-amber-400 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    ) : null
                  })()}

                  <div className="mt-auto pt-4">
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-amber-400">
                      Continue learning →
                    </span>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </main>
  )
}
