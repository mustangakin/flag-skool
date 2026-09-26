import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { getCommunityAdminRole, getCommunityBySlug, getViewerProfile } from '@/lib/community'
import { getClassroomCourse, canAccessCourse } from '@/lib/classroom'
import { prisma } from '@/lib/prisma'
import { getSignedVideoUrl } from '@/lib/supabase/storage'
import { parseVideoUrl } from '@/lib/about-media'
import { CoursePlayer } from '@/components/classroom/course-player'
import { Card } from '@/components/ui/card'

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

  if (!isAdmin && !canAccessCourse(viewer.level, course.unlock_level)) {
    return (
      <Card className="mx-auto max-w-md p-10 text-center">
        <span className="text-3xl">🔒</span>
        <h1 className="mt-3 text-lg font-semibold text-fg">{course.title}</h1>
        <p className="mt-2 text-sm text-fg-muted">
          This course unlocks at Level {course.unlock_level}.
        </p>
      </Card>
    )
  }

  const allLessons = course.modules.flatMap((m) => m.lessons)
  const currentLesson = allLessons.find((l) => l.id === lessonId)
  if (!currentLesson) notFound()

  const completed = await prisma.lessonProgress.findMany({
    where: {
      user_id: viewer.id,
      completed: true,
      lesson: { module: { course_id: course.id } },
    },
    select: { lesson_id: true },
  })
  const completedLessonIds = completed.map((c) => c.lesson_id)

  const signedVideoUrls: Record<string, string> = {}
  for (const lesson of allLessons) {
    if (lesson.video_storage_path && !parseVideoUrl(lesson.video_storage_path)) {
      const url = await getSignedVideoUrl(lesson.video_storage_path).catch(() => null)
      if (url) signedVideoUrls[lesson.id] = url
    }
  }

  return (
    <CoursePlayer
      courseId={course.id}
      courseSlug={course.slug}
      courseTitle={course.title}
      communitySlug={community.slug}
      modules={course.modules}
      initialLessonId={lessonId}
      initialCompletedIds={completedLessonIds}
      isAdmin={isAdmin}
      signedVideoUrls={signedVideoUrls}
    />
  )
}
