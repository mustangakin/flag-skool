import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'

type PageProps = { params: Promise<{ id: string }> }

/** Retired: course editing moved inline to /<community>/classroom/<slug>/edit. */
export default async function AdminCourseRedirect({ params }: PageProps) {
  const { id } = await params
  const course = await prisma.course.findUnique({
    where: { id },
    select: { slug: true, community: { select: { slug: true } } },
  })
  redirect(course?.community ? `/${course.community.slug}/classroom/${course.slug}/edit` : '/discover')
}
