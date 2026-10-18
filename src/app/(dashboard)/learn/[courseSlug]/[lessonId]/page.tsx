import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'

/** The learn route moved into the community Classroom. Redirect old links. */
export default async function LearnRedirect({
  params,
}: {
  params: Promise<{ courseSlug: string; lessonId: string }>
}) {
  const { courseSlug, lessonId } = await params
  const course = await prisma.course.findUnique({
    where: { slug: courseSlug },
    select: { community: { select: { slug: true } } },
  })
  redirect(course?.community ? `/${course.community.slug}/classroom/${courseSlug}/${lessonId}` : '/discover')
}
