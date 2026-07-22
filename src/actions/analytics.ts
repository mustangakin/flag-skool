'use server'

import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

export type CourseAnalytics = {
  id: string
  title: string
  slug: string
  status: string
  enrollments: number
  revenueKobo: number
}

export type RecentPayment = {
  reference: string
  amount_kobo: number
  paid_at: string | null
  courseTitle: string
}

export type AnalyticsData = {
  totalRevenueKobo: number
  totalEnrollments: number
  publishedCourses: number
  courses: CourseAnalytics[]
  recentPayments: RecentPayment[]
}

export async function getRevenueAnalytics(): Promise<AnalyticsData> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return emptyAnalytics()

  const [revenueResult, totalEnrollments, courses, recentPayments] = await Promise.all([
    prisma.payment.aggregate({
      _sum: { amount_kobo: true },
      where: { course: { creator_id: user.id }, paystack_status: 'success' },
    }).catch(() => ({ _sum: { amount_kobo: 0 } })),

    prisma.enrollment.count({
      where: { course: { creator_id: user.id } },
    }).catch(() => 0),

    prisma.course.findMany({
      where: { creator_id: user.id },
      orderBy: { created_at: 'desc' },
      include: {
        _count: { select: { enrollments: true } },
        payments: {
          where: { paystack_status: 'success' },
          select: { amount_kobo: true },
        },
      },
    }).catch(() => []),

    prisma.payment.findMany({
      where: { course: { creator_id: user.id }, paystack_status: 'success' },
      orderBy: { paid_at: 'desc' },
      take: 10,
      include: { course: { select: { title: true } } },
    }).catch(() => []),
  ])

  const totalRevenueKobo = revenueResult._sum.amount_kobo ?? 0
  const publishedCourses = courses.filter((c) => c.status === 'published').length

  return {
    totalRevenueKobo,
    totalEnrollments,
    publishedCourses,
    courses: courses
      .map((c) => ({
        id: c.id,
        title: c.title,
        slug: c.slug,
        status: c.status,
        enrollments: c._count.enrollments,
        revenueKobo: c.payments.reduce((sum, p) => sum + p.amount_kobo, 0),
      }))
      .sort((a, b) => b.revenueKobo - a.revenueKobo),
    recentPayments: recentPayments.map((p) => ({
      reference: p.paystack_reference,
      amount_kobo: p.amount_kobo,
      paid_at: p.paid_at ? p.paid_at.toString() : null,
      courseTitle: p.course?.title ?? (p.kind === 'membership' ? 'Community membership' : '—'),
    })),
  }
}

function emptyAnalytics(): AnalyticsData {
  return {
    totalRevenueKobo: 0,
    totalEnrollments: 0,
    publishedCourses: 0,
    courses: [],
    recentPayments: [],
  }
}
