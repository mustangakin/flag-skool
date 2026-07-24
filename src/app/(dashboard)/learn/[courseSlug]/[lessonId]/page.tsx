import { redirect } from 'next/navigation'

/** The learn route moved into the community Classroom. Redirect old links. */
export default async function LearnRedirect({
  params,
}: {
  params: Promise<{ courseSlug: string; lessonId: string }>
}) {
  const { courseSlug, lessonId } = await params
  redirect(`/flag-skool/classroom/${courseSlug}/${lessonId}`)
}
