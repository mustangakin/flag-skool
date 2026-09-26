import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { CoursePlayerPage } from '@/components/classroom/course-player-page'

type Props = {
  searchParams: Promise<{ view?: string }>
  params: Promise<{ communitySlug: string; courseSlug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { courseSlug } = await params
  const course = await prisma.course
    .findUnique({ where: { slug: courseSlug }, select: { title: true } })
    .catch(() => null)
  return { title: `${course?.title ?? 'Course'} — Classroom — Flag Skool`, robots: { index: false } }
}

export default async function CourseEntryPage({ params, searchParams }: Props) {
  const { view } = await searchParams
  const { communitySlug, courseSlug } = await params
  return <CoursePlayerPage communitySlug={communitySlug} courseSlug={courseSlug} viewAsMember={view === 'member'} />
}
