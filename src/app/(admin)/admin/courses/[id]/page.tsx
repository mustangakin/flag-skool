import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'

type PageProps = { params: Promise<{ id: string }> }

/** Retired: course editing moved inline to /classroom/<slug>/edit. */
export default async function AdminCourseRedirect({ params }: PageProps) {
  const { id } = await params
  const course = await prisma.course.findUnique({ where: { id }, select: { slug: true } })
  redirect(course ? `/flag-skool/classroom/${course.slug}/edit` : '/flag-skool/classroom')
}
