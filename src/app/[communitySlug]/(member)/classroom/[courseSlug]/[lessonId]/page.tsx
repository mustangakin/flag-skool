import { notFound, redirect } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import { getCommunityAdminRole, getCommunityBySlug, getViewerProfile } from '@/lib/community'
import { getClassroomCourse, canAccessCourse } from '@/lib/classroom'
import { prisma } from '@/lib/prisma'
import { getSignedVideoUrl } from '@/lib/supabase/storage'
import { VideoPlayer } from '@/components/video/VideoPlayer'
import { LessonSidebar } from '@/components/video/LessonSidebar'

type Props = { params: Promise<{ communitySlug: string; courseSlug: string; lessonId: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lessonId } = await params
  const lesson = await prisma.lesson
    .findUnique({ where: { id: lessonId }, select: { title: true } })
    .catch(() => null)
  return { title: lesson ? `${lesson.title} — Classroom` : 'Lesson', robots: { index: false } }
}

export default async function ClassroomLessonPage({ params }: Props) {
  const { communitySlug, courseSlug, lessonId } = await params
  const community = await getCommunityBySlug(communitySlug)
  const viewer = await getViewerProfile()
  if (!community || !viewer) return null

  const isAdmin = (await getCommunityAdminRole(community, viewer.id)) !== null
  const course = await getClassroomCourse(courseSlug, community.id, { includeDrafts: isAdmin })
  if (!course) notFound()

  if (!canAccessCourse(viewer.level, course.unlock_level)) {
    redirect(`/${communitySlug}/classroom/${courseSlug}`)
  }

  const lessons = course.modules.flatMap((m) => m.lessons)
  const currentLesson = lessons.find((l) => l.id === lessonId)
  if (!currentLesson) notFound()

  const [signedUrl, savedProgress, completedRows] = await Promise.all([
    currentLesson.video_storage_path ? getSignedVideoUrl(currentLesson.video_storage_path) : null,
    prisma.lessonProgress.findUnique({
      where: { user_id_lesson_id: { user_id: viewer.id, lesson_id: lessonId } },
    }),
    prisma.lessonProgress.findMany({
      where: { user_id: viewer.id, completed: true, lesson: { id: { in: lessons.map((l) => l.id) } } },
      select: { lesson_id: true },
    }),
  ])

  const completedLessonIds = completedRows.map((r) => r.lesson_id)
  const progressPct =
    lessons.length > 0 ? Math.round((completedLessonIds.length / lessons.length) * 100) : 0

  return (
    <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
      <div className="hidden lg:block">
        <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-hidden rounded-card border border-border">
          <LessonSidebar
            modules={course.modules}
            currentLessonId={lessonId}
            communitySlug={communitySlug}
            courseSlug={courseSlug}
            courseTitle={course.title}
            completedLessonIds={completedLessonIds}
            progressPct={progressPct}
          />
        </div>
      </div>

      <main className="min-w-0">
        <Link href={`/${communitySlug}/classroom`} className="mb-3 inline-block text-sm text-fg-muted hover:text-fg">
          ← All courses
        </Link>

        {signedUrl ? (
          <VideoPlayer
            src={signedUrl}
            lessonId={lessonId}
            initialProgress={savedProgress?.progress_seconds ?? 0}
            duration={currentLesson.duration_seconds}
          />
        ) : (
          <div className="flex aspect-video items-center justify-center rounded-card border border-border bg-surface">
            <p className="text-fg-subtle">No video uploaded for this lesson yet.</p>
          </div>
        )}

        <div className="mt-6">
          <h1 className="text-2xl font-bold tracking-tight text-fg">{currentLesson.title}</h1>
          {currentLesson.description && (
            <p className="mt-3 leading-relaxed text-fg-muted">{currentLesson.description}</p>
          )}
          {currentLesson.content_html && (
            <div className="prose prose-sm mt-4 max-w-none whitespace-pre-line text-fg-muted">
              {currentLesson.content_html}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
