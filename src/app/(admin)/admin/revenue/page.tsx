import type { Metadata } from 'next'
import Link from 'next/link'
import { getRevenueAnalytics } from '@/actions/analytics'
import { Badge } from '@/components/ui/badge'
import { formatNaira } from '@/lib/utils'

export const metadata: Metadata = { title: 'Revenue — Flag School Admin' }

export default async function RevenuePage() {
  const data = await getRevenueAnalytics()

  const stats = [
    { label: 'Total revenue', value: formatNaira(data.totalRevenueKobo), amber: true },
    { label: 'Total enrollments', value: data.totalEnrollments, amber: false },
    { label: 'Published courses', value: data.publishedCourses, amber: false },
  ]

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-fg">Revenue</h1>
        <p className="mt-1 text-sm text-fg-muted">Sales and enrollment overview</p>
      </header>

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-border bg-surface p-6">
            <p className="text-sm text-fg-muted">{stat.label}</p>
            <p className={`mt-1 text-3xl font-bold ${stat.amber ? 'text-accent' : 'text-fg'}`}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Per-course breakdown */}
      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-widest text-fg-subtle">
          By course
        </h2>
        {data.courses.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface p-10 text-center">
            <p className="text-fg-subtle">No courses yet.</p>
            <Link
              href="/admin/courses/new"
              className="mt-3 inline-block text-sm font-medium text-accent transition-colors hover:text-accent-hover"
            >
              Create your first course →
            </Link>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-border">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-surface">
                <tr>
                  {['Course', 'Status', 'Enrollments', 'Revenue', ''].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-fg-subtle"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-bg">
                {data.courses.map((course) => (
                  <tr key={course.id} className="transition-colors hover:bg-surface/50">
                    <td className="px-4 py-3 font-medium text-fg">{course.title}</td>
                    <td className="px-4 py-3">
                      <Badge variant={course.status as 'draft' | 'published' | 'archived'} />
                    </td>
                    <td className="px-4 py-3 text-fg-muted">{course.enrollments}</td>
                    <td className="px-4 py-3 font-medium text-accent">
                      {formatNaira(course.revenueKobo)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/courses/${course.id}`}
                        className="text-accent transition-colors hover:text-accent-hover"
                      >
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

      {/* Recent payments */}
      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-widest text-fg-subtle">
          Recent payments
        </h2>
        {data.recentPayments.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface p-10 text-center">
            <p className="text-fg-subtle">No payments received yet.</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-border">
            <ul className="divide-y divide-border">
              {data.recentPayments.map((payment) => (
                <li
                  key={payment.reference}
                  className="flex items-center justify-between bg-bg px-4 py-3 hover:bg-surface/50 transition-colors"
                >
                  <div>
                    <p className="font-medium text-fg">{payment.courseTitle}</p>
                    <p className="mt-0.5 text-xs text-fg-subtle">
                      {payment.paid_at
                        ? new Date(payment.paid_at).toLocaleDateString('en-NG', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '—'}
                    </p>
                  </div>
                  <span className="font-semibold text-accent">
                    {formatNaira(payment.amount_kobo)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  )
}
