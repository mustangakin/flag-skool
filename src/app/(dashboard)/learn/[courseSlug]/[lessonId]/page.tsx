import { notFound, redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { checkEnrollment } from '@/actions/enrollments'
import { getSignedVideoUrl } from '@/lib/supabase/storage'
import { VideoPlayer } from '@/components/video/VideoPlayer'
import { LessonSidebar } from '@/components/video/LessonSidebar'

type Props = {
  params: Promise<{ courseSlug: string; lessonId: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lessonId } = await params
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    select: { title: true, module: { select: { course: { select: { title: true } } } } },
  }).catch(() => null)
  if (!lesson) return { title: 'Lesson' }
  return {
    title: `${lesson.title} — ${lesson.module.course.title}`,
    robots: { index: false },
  }
}

export default async function LessonPage({ params }: Props) {
  const { courseSlug, lessonId } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const course = await prisma.course.findUnique({
    where: { slug: courseSlug, status: 'published' },
    include: {
      modules: {
        include: { lessons: { orderBy: { sort_order: 'asc' } } },
        orderBy: { sort_order: 'asc' },
      },
    },
  })

  if (!course) notFound()

  const currentLesson = course.modules
    .flatMap((m) => m.lessons)
    .find((l) => l.id === lessonId)

  if (!currentLesson) notFound()

  const isEnrolled = await checkEnrollment(course.id)

  if (!isEnrolled && !currentLesson.is_preview) {
    redirect(`/courses/${courseSlug}`)
  }

  const [signedUrl, savedProgress, completedRows] = await Promise.all([
    currentLesson.video_storage_path
      ? getSignedVideoUrl(currentLesson.video_storage_path)
      : null,
    prisma.lessonProgress.findUnique({
      where: { user_id_lesson_id: { user_id: user.id, lesson_id: lessonId } },
    }),
    prisma.lessonProgress.findMany({
      where: { user_id: user.id, completed: true },
      select: { lesson_id: true },
    }),
  ])

  const completedLessonIds = completedRows.map((r) => r.lesson_id)

  return (
    <div className="-mx-4 -my-8 flex h-[calc(100vh-4rem)] sm:-mx-6 lg:-mx-8">
      {/* Sidebar */}
      <div className="hidden w-80 shrink-0 lg:flex lg:flex-col">
        <LessonSidebar
          modules={course.modules}
          currentLessonId={lessonId}
          isEnrolled={isEnrolled}
          courseSlug={courseSlug}
          completedLessonIds={completedLessonIds}
        />
      </div>

      {/* Main content */}
      <main className="flex flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
          {/* Video or placeholder */}
          {signedUrl ? (
            <VideoPlayer
              src={signedUrl}
              lessonId={lessonId}
              initialProgress={savedProgress?.progress_seconds ?? 0}
              duration={currentLesson.duration_seconds}
            />
          ) : (
            <div className="flex aspect-video items-center justify-center rounded-2xl border border-stone-800 bg-stone-900">
              <p className="text-stone-500">No video uploaded for this lesson yet.</p>
            </div>
          )}

          {/* Lesson info */}
          <div className="mt-6">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              {currentLesson.title}
            </h1>

            {currentLesson.description && (
              <p className="mt-3 leading-relaxed text-stone-400">
                {currentLesson.description}
              </p>
            )}
          </div>

          {/* Back link */}
          <div className="mt-8 border-t border-stone-800 pt-6">
            <a
              href={`/courses/${courseSlug}`}
              className="text-sm text-amber-400 transition-colors hover:text-amber-300"
            >
              ← Back to course
            </a>
          </div>
        </div>
      </main>
    </div>
  )
}
