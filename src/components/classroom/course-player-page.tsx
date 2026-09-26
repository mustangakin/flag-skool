import { notFound } from 'next/navigation'
import { getCommunityAdminRole, getCommunityBySlug, getViewerProfile } from '@/lib/community'
import { getClassroomCourse, getCourseLockForViewer } from '@/lib/classroom'
import { prisma } from '@/lib/prisma'
import { getSignedVideoUrl } from '@/lib/supabase/storage'
import { parseVideoUrl } from '@/lib/about-media'
import { CoursePlayer } from '@/components/classroom/course-player'
import { Card } from '@/components/ui/card'

type Props = {
  communitySlug: string
  courseSlug: string
  lessonId?: string
}

/** Server shell shared by the course and lesson routes: access gate, progress, signed media. */
export async function CoursePlayerPage({ communitySlug, courseSlug, lessonId }: Props) {
  const community = await getCommunityBySlug(communitySlug)
  const viewer = await getViewerProfile()
  if (!community || !viewer) return null

  const isAdmin = (await getCommunityAdminRole(community, viewer.id)) !== null
  const course = await getClassroomCourse(courseSlug, community.id, { includeDrafts: isAdmin })
  if (!course) notFound()

  const lock = await getCourseLockForViewer(course, community.id, viewer.id, viewer.level, isAdmin)
  if (lock.locked) {
    return (
      <Card className="mx-auto max-w-md p-10 text-center">
        <span className="text-3xl" aria-hidden>
          🔒
        </span>
        <h1 className="mt-3 text-lg font-semibold text-fg">{course.title}</h1>
        <p className="mt-2 text-sm text-fg-muted">{lock.reason}</p>
      </Card>
    )
  }

  const allLessons = course.modules.flatMap((m) => m.lessons)
  if (lessonId && !allLessons.some((l) => l.id === lessonId)) notFound()

  const completed = await prisma.lessonProgress.findMany({
    where: { user_id: viewer.id, completed: true, lesson: { module: { course_id: course.id } } },
    select: { lesson_id: true },
  })

  const uploadedVideos = allLessons.filter(
    (l) => l.video_storage_path && !parseVideoUrl(l.video_storage_path),
  )
  const signed = await Promise.all(
    uploadedVideos.map(async (l) => {
      const url = await getSignedVideoUrl(l.video_storage_path!).catch(() => null)
      return [l.id, url] as const
    }),
  )
  const signedVideoUrls = Object.fromEntries(signed.filter(([, url]) => url !== null)) as Record<
    string,
    string
  >

  return (
    <CoursePlayer
      courseId={course.id}
      courseSlug={course.slug}
      courseTitle={course.title}
      communitySlug={community.slug}
      modules={course.modules}
      initialLessonId={lessonId}
      initialCompletedIds={completed.map((c) => c.lesson_id)}
      isAdmin={isAdmin}
      signedVideoUrls={signedVideoUrls}
    />
  )
}
