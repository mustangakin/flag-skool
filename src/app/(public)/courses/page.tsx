import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { CourseCard } from '@/components/course/CourseCard'

export const metadata: Metadata = {
  title: 'Courses — Flag School',
  description: 'Browse courses built by African practitioners. Pay with Paystack.',
}

export default async function CoursesPage() {
  const courses = await prisma.course.findMany({
    where: { status: 'published' },
    include: { _count: { select: { enrollments: true } } },
    orderBy: { created_at: 'desc' },
  }).catch(() => [])

  return (
    <main className="min-h-screen bg-stone-950 px-6 py-16">
      <div className="mx-auto max-w-6xl">
        <header className="mb-12">
          <h1 className="text-4xl font-bold tracking-tight text-white">
            All courses
          </h1>
          <p className="mt-3 text-stone-400">
            {courses.length > 0
              ? `${courses.length} course${courses.length !== 1 ? 's' : ''} available`
              : 'Check back soon — courses are coming.'}
          </p>
        </header>

        {courses.length === 0 ? (
          <div className="rounded-2xl border border-stone-800 bg-stone-900 p-16 text-center">
            <p className="text-stone-400">No courses published yet.</p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
