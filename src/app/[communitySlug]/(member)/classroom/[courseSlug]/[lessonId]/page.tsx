import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { CoursePlayerPage } from '@/components/classroom/course-player-page'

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
  return <CoursePlayerPage communitySlug={communitySlug} courseSlug={courseSlug} lessonId={lessonId} />
}
