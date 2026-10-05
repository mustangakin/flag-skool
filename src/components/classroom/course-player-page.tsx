import { notFound } from 'next/navigation'
import { getCommunityAdminRole, getCommunityBySlug, getViewerProfile } from '@/lib/community'
import { hasRole } from '@/lib/community-roles'
import { getClassroomCourse, getCourseLockForViewer } from '@/lib/classroom'
import { prisma } from '@/lib/prisma'
import { getSignedResourceUrls, getSignedVideoUrl } from '@/lib/supabase/storage'
import { lessonBodyHtml } from '@/lib/lesson-html'
import { parseVideoUrl } from '@/lib/about-media'
import { CoursePlayer } from '@/components/classroom/course-player'
import { Lock } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import { buttonClasses } from '@/components/ui/button-classes'
import Link from 'next/link'

type Props = {
  communitySlug: string
  courseSlug: string
  lessonId?: string
  /** Admins opened "View as member" from the course card. */
  viewAsMember?: boolean
}

/** Server shell shared by the course and lesson routes: access gate, progress, signed media. */
export async function CoursePlayerPage({ communitySlug, courseSlug, lessonId, viewAsMember = false }: Props) {
  const community = await getCommunityBySlug(communitySlug)
  const viewer = await getViewerProfile()
  if (!community || !viewer) return null

  const isAdmin = hasRole(await getCommunityAdminRole(community, viewer.id), 'admin')
  const course = await getClassroomCourse(courseSlug, community.id, { includeDrafts: isAdmin })
  if (!course) notFound()

  const lock = await getCourseLockForViewer(course, community.id, viewer.id, viewer.level, isAdmin)
  if (lock.locked) {
    return (
      <div className="mx-auto max-w-md rounded-card border border-border bg-surface">
        <EmptyState
          icon={Lock}
          title={course.title}
          description={lock.reason}
          action={
            <Link href={`/${community.slug}/classroom`} className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
              Back to the classroom
            </Link>
          }
        />
      </div>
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

  const signedResourceUrls = await getSignedResourceUrls(
    allLessons.flatMap((l) => l.resources.filter((r) => r.file_type === 'file').map((r) => r.file_storage_path)),
  )

  // Page bodies are sanitized on save too; this also covers older rows.
  const modules = course.modules.map((mod) => ({
    ...mod,
    lessons: mod.lessons.map((l) => ({ ...l, content_html: lessonBodyHtml(l.content_html) })),
  }))

  return (
    <CoursePlayer
      courseId={course.id}
      courseSlug={course.slug}
      courseTitle={course.title}
      communitySlug={community.slug}
      modules={modules}
      initialLessonId={lessonId}
      initialCompletedIds={completed.map((c) => c.lesson_id)}
      isAdmin={isAdmin}
      initialViewAsMember={isAdmin && viewAsMember}
      signedVideoUrls={signedVideoUrls}
      signedResourceUrls={signedResourceUrls}
    />
  )
}
