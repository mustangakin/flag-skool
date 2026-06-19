import type { Metadata } from 'next'
import Link from 'next/link'
import { CourseForm } from '@/components/admin/course-form'

export const metadata: Metadata = { title: 'New Course — Flag School Admin' }

export default function NewCoursePage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <Link href="/admin/courses" className="text-sm text-stone-500 hover:text-stone-300 transition-colors">
          ← Back to courses
        </Link>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-white">Create a course</h1>
        <p className="mt-1 text-sm text-stone-400">
          Fill in the details below. You can add modules and lessons after saving.
        </p>
      </header>
      <CourseForm mode="create" />
    </div>
  )
}
