import type { Metadata } from 'next'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatNaira } from '@/lib/utils'

export const metadata: Metadata = { title: 'Admin Overview — Flag School' }

export default async function AdminOverviewPage() {
  const supabase = await createClient()
  const { data: { user } = { user: null } } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }))

  const [courseCount, totalEnrollments, recentCourses] = await Promise.all([
    prisma.course.count({ where: { creator_id: user?.id } }).catch(() => 0),
    prisma.enrollment.count({
      where: { course: { creator_id: user?.id } },
    }).catch(() => 0),
    prisma.course.findMany({
      where: { creator_id: user?.id },
      orderBy: { created_at: 'desc' },
      take: 5,
    }).catch(() => []),
  ])

  return (
    <div className="space-y-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Overview</h1>
          <p className="mt-1 text-sm text-stone-400">Your Flag School creator dashboard</p>
        </div>
        <Link href="/admin/courses/new">
          <Button variant="primary" size="sm">+ New course</Button>
        </Link>
      </header>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Total courses', value: courseCount },
          { label: 'Total enrollments', value: totalEnrollments },
          { label: 'Published', value: recentCourses.filter((c) => c.status === 'published').length },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-stone-800 bg-stone-900 p-6">
            <p className="text-sm text-stone-400">{stat.label}</p>
            <p className="mt-1 text-3xl font-bold text-white">{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Recent courses */}
      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-widest text-stone-500">
          Recent courses
        </h2>
        {recentCourses.length === 0 ? (
          <div className="rounded-2xl border border-stone-800 bg-stone-900 p-10 text-center">
            <p className="text-stone-500">No courses yet.</p>
            <Link href="/admin/courses/new" className="mt-3 inline-block text-sm font-medium text-amber-400 hover:text-amber-300 transition-colors">
              Create your first course →
            </Link>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-stone-800">
            <table className="w-full text-sm">
              <thead className="border-b border-stone-800 bg-stone-900">
                <tr>
                  {['Course', 'Price', 'Status', ''].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-stone-500">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800 bg-stone-950">
                {recentCourses.map((course) => (
                  <tr key={course.id} className="hover:bg-stone-900/50 transition-colors">
                    <td className="px-4 py-3 font-medium text-white">{course.title}</td>
                    <td className="px-4 py-3 text-stone-400">{formatNaira(course.price_ngn)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={course.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/admin/courses/${course.id}`} className="text-amber-400 hover:text-amber-300 transition-colors">
                        Edit →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
