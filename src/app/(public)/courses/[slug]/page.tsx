import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'

/**
 * Individual course sales pages are superseded by the membership model: courses
 * live in their community's Classroom. Send old links to that community's page.
 */
export default async function CourseDetailRedirect({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const course = await prisma.course.findUnique({
    where: { slug },
    select: { community: { select: { slug: true } } },
  })
  redirect(course?.community ? `/${course.community.slug}` : '/discover')
}
