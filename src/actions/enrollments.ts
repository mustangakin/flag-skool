'use server'

import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import type { EnrollmentWithCourse } from '@/types/database'

export async function checkEnrollment(courseId: string): Promise<boolean> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return false

    const enrollment = await prisma.enrollment.findFirst({
      where: { user_id: user.id, course_id: courseId, status: 'active' },
    })

    return enrollment !== null
  } catch {
    return false
  }
}

export async function getMyEnrollments(): Promise<EnrollmentWithCourse[]> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  const enrollments = await prisma.enrollment.findMany({
    where: { user_id: user.id, status: 'active' },
    include: { course: true },
    orderBy: { enrolled_at: 'desc' },
  }).catch(() => [])

  return enrollments as EnrollmentWithCourse[]
}
