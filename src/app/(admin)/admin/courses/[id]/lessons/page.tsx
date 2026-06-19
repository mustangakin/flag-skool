import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { LessonManager } from '@/components/admin/lesson-manager'
import { Badge } from '@/components/ui/badge'

export const metadata: Metadata = { title: 'Manage Lessons — Flag School Admin' }

type Props = { params: Promise<{ id: string }> }

export default async function LessonsPage({ params }: Props) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } = { user: null } } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }))

  const course = await prisma.course.findUnique({
    where: { id },
    include: {
      modules: {
        orderBy: { sort_order: 'asc' },
        include: {
          lessons: { orderBy: { sort_order: 'asc' } },
        },
      },
    },
  }).catch(() => null)

  if (!course || course.creator_id !== user?.id) notFound()

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <Link href="/admin/courses" className="text-sm text-stone-500 hover:text-stone-300 transition-colors">
              ← Courses
            </Link>
            <span className="text-stone-700">/</span>
            <Link
              href={`/admin/courses/${id}`}
              className="text-sm text-stone-500 hover:text-stone-300 transition-colors"
            >
              {course.title}
            </Link>
          </div>
          <div className="mt-2 flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-white">Lessons</h1>
            <Badge variant={course.status} />
          </div>
        </div>
      </header>

      <LessonManager courseId={id} initialModules={course.modules} courseStatus={course.status} />
    </div>
  )
}
