import type { Metadata } from 'next'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatNaira } from '@/lib/utils'

export const metadata: Metadata = { title: 'Courses — Flag School Admin' }

export default async function AdminCoursesPage() {
  const supabase = await createClient()
  const { data: { user } = { user: null } } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }))

  const courses = await prisma.course.findMany({
    where: { creator_id: user?.id },
    orderBy: { created_at: 'desc' },
    include: {
      _count: { select: { modules: true, enrollments: true } },
    },
  }).catch(() => [])

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Courses</h1>
          <p className="mt-1 text-sm text-stone-400">{courses.length} course{courses.length !== 1 ? 's' : ''}</p>
        </div>
        <Link href="/admin/courses/new">
          <Button variant="primary" size="sm">+ New course</Button>
        </Link>
      </header>

      {courses.length === 0 ? (
        <div className="rounded-2xl border border-stone-800 bg-stone-900 p-16 text-center">
          <p className="text-stone-400">You haven&apos;t created any courses yet.</p>
          <Link href="/admin/courses/new" className="mt-4 inline-block text-sm font-medium text-amber-400 hover:text-amber-300 transition-colors">
            Create your first course →
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-stone-800">
          <table className="w-full text-sm">
            <thead className="border-b border-stone-800 bg-stone-900">
              <tr>
                {['Course', 'Price', 'Modules', 'Enrollments', 'Status', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-stone-500">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800 bg-stone-950">
              {courses.map((course) => (
                <tr key={course.id} className="hover:bg-stone-900/50 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-medium text-white">{course.title}</p>
                    <p className="text-xs text-stone-500">{course.slug}</p>
                  </td>
                  <td className="px-4 py-3 text-stone-300">{formatNaira(course.price_ngn)}</td>
                  <td className="px-4 py-3 text-stone-400">{course._count.modules}</td>
                  <td className="px-4 py-3 text-stone-400">{course._count.enrollments}</td>
                  <td className="px-4 py-3"><Badge variant={course.status} /></td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-3">
                      <Link
                        href={`/admin/courses/${course.id}/lessons`}
                        className="text-xs text-stone-400 hover:text-white transition-colors"
                      >
                        Lessons
                      </Link>
                      <Link
                        href={`/admin/courses/${course.id}`}
                        className="text-xs text-amber-400 hover:text-amber-300 transition-colors"
                      >
                        Edit →
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
