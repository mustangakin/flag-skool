import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { CourseForm } from '@/components/admin/course-form'

export const metadata: Metadata = { title: 'Edit Course — Flag School Admin' }

type Props = { params: Promise<{ id: string }> }

export default async function EditCoursePage({ params }: Props) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } = { user: null } } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }))

  const course = await prisma.course.findUnique({ where: { id } }).catch(() => null)
  if (!course || course.creator_id !== user?.id) notFound()

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <div className="flex items-center gap-4">
          <Link href="/admin/courses" className="text-sm text-stone-500 hover:text-stone-300 transition-colors">
            ← Courses
          </Link>
          <span className="text-stone-700">/</span>
          <Link
            href={`/admin/courses/${id}/lessons`}
            className="text-sm text-stone-500 hover:text-stone-300 transition-colors"
          >
            Lessons
          </Link>
        </div>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-white">{course.title}</h1>
      </header>
      <CourseForm mode="edit" course={course} />
    </div>
  )
}
