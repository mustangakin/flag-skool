import { notFound, redirect } from 'next/navigation'
import { getCommunityBySlug, getViewerProfile } from '@/lib/community'
import { getClassroomCourse, canAccessCourse } from '@/lib/classroom'
import { prisma } from '@/lib/prisma'
import { Card } from '@/components/ui/card'

type Props = { params: Promise<{ communitySlug: string; courseSlug: string }> }

export default async function CourseEntryPage({ params }: Props) {
  const { communitySlug, courseSlug } = await params
  const community = await getCommunityBySlug(communitySlug)
  const viewer = await getViewerProfile()
  if (!community || !viewer) return null

  const course = await getClassroomCourse(courseSlug, community.id)
  if (!course) notFound()

  if (!canAccessCourse(viewer.level, course.unlock_level)) {
    return (
      <Card className="mx-auto max-w-md p-10 text-center">
        <span className="text-3xl">🔒</span>
        <h1 className="mt-3 text-lg font-semibold text-fg">{course.title}</h1>
        <p className="mt-2 text-sm text-fg-muted">
          This course unlocks at Level {course.unlock_level}. Keep contributing to
          level up — you&apos;re at Level {viewer.level}.
        </p>
      </Card>
    )
  }

  const lessons = course.modules.flatMap((m) => m.lessons)
  if (lessons.length === 0) notFound()

  const completed = await prisma.lessonProgress.findMany({
    where: { user_id: viewer.id, completed: true, lesson: { id: { in: lessons.map((l) => l.id) } } },
    select: { lesson_id: true },
  })
  const completedSet = new Set(completed.map((c) => c.lesson_id))
  const nextLesson = lessons.find((l) => !completedSet.has(l.id)) ?? lessons[0]

  redirect(`/${communitySlug}/classroom/${courseSlug}/${nextLesson.id}`)
}
