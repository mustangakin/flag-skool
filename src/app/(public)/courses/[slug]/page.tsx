import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { checkEnrollment } from '@/actions/enrollments'
import { CourseCurriculum } from '@/components/course/CourseCurriculum'
import { PaystackButton } from '@/components/payment/PaystackButton'
import { formatNaira } from '@/lib/utils'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const course = await prisma.course.findUnique({
    where: { slug, status: 'published' },
    select: { title: true, description: true, thumbnail_url: true },
  }).catch(() => null)

  if (!course) return { title: 'Course not found' }

  const description = course.description.slice(0, 160)

  return {
    title: course.title,
    description,
    openGraph: {
      title: course.title,
      description,
      type: 'article',
      ...(course.thumbnail_url && {
        images: [{ url: course.thumbnail_url, width: 1200, height: 630 }],
      }),
    },
    twitter: {
      title: course.title,
      description,
      ...(course.thumbnail_url && { images: [course.thumbnail_url] }),
    },
  }
}

export default async function CourseDetailPage({ params }: Props) {
  const { slug } = await params

  const course = await prisma.course.findUnique({
    where: { slug, status: 'published' },
    include: {
      modules: {
        include: { lessons: { orderBy: { sort_order: 'asc' } } },
        orderBy: { sort_order: 'asc' },
      },
      _count: { select: { enrollments: true } },
    },
  }).catch(() => null)

  if (!course) notFound()

  const isEnrolled = await checkEnrollment(course.id)

  const firstLesson = course.modules[0]?.lessons[0] ?? null

  const totalLessons = course.modules.reduce((sum, m) => sum + m.lessons.length, 0)

  return (
    <main className="min-h-screen bg-stone-950">
      {/* Hero */}
      <div className="border-b border-stone-800 bg-stone-900 px-6 py-12">
        <div className="mx-auto max-w-6xl">
          {course.category && (
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-amber-400">
              {course.category}
            </p>
          )}
          <h1 className="max-w-3xl text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
            {course.title}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-stone-400">
            {course.description}
          </p>
          <p className="mt-4 text-sm text-stone-500">
            {course._count.enrollments} student{course._count.enrollments !== 1 ? 's' : ''} enrolled
            {totalLessons > 0 && ` · ${totalLessons} lesson${totalLessons !== 1 ? 's' : ''}`}
          </p>
        </div>
      </div>

      {/* Body */}
      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="grid gap-10 lg:grid-cols-3">
          {/* Curriculum */}
          <div className="lg:col-span-2">
            <CourseCurriculum modules={course.modules} isEnrolled={isEnrolled} />
          </div>

          {/* Purchase card */}
          <aside>
            <div className="sticky top-8 rounded-2xl border border-stone-800 bg-stone-900 p-6 space-y-5">
              {course.modules[0]?.lessons[0]?.video_storage_path == null ? null : (
                <div className="aspect-video w-full overflow-hidden rounded-xl bg-stone-800">
                  <div className="h-full w-full bg-[radial-gradient(ellipse_at_top_left,_oklch(35%_0.12_60/0.3),_oklch(15%_0.05_60/0.2))] flex items-center justify-center">
                    <span className="text-3xl opacity-50">▶</span>
                  </div>
                </div>
              )}

              <div>
                <p className="text-3xl font-bold text-amber-400">{formatNaira(course.price_ngn)}</p>
                <p className="mt-1 text-xs text-stone-500">One-time payment · Lifetime access</p>
              </div>

              <PaystackButton
                courseId={course.id}
                isEnrolled={isEnrolled}
                firstLessonId={firstLesson?.id ?? null}
                courseSlug={course.slug}
              />

              <ul className="space-y-2 text-sm text-stone-400">
                <li>✓ {totalLessons} lesson{totalLessons !== 1 ? 's' : ''} on demand</li>
                <li>✓ Pay with Nigerian card, bank transfer, or USSD</li>
                <li>✓ Lifetime access — watch at your own pace</li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </main>
  )
}
