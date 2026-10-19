import 'server-only'

import { prisma } from '@/lib/prisma'
import { computeLevel } from '@/lib/gamification'
import { daysSinceJoined } from '@/lib/course-access'
import type { Principal } from '@/server/principal'
import { resolveScope, type CourseScope } from '@/server/agent/knowledge/scope'

/** Load the facts and resolve which published courses an answer may use. */
export async function loadCourseScope(principal: Principal, visibility: 'private' | 'public'): Promise<CourseScope> {
  const [courses, profile, membership, enrollments] = await Promise.all([
    prisma.course.findMany({
      where: { community_id: principal.community.id, status: 'published' },
      orderBy: [{ sort_order: 'asc' }, { created_at: 'asc' }],
      select: { id: true, title: true, slug: true, access_type: true, unlock_level: true, unlock_after_days: true },
    }),
    prisma.profile.findUnique({ where: { id: principal.userId }, select: { points: true } }),
    prisma.membership.findUnique({
      where: { community_id_user_id: { community_id: principal.community.id, user_id: principal.userId } },
      select: { joined_at: true },
    }),
    prisma.enrollment.findMany({
      where: { user_id: principal.userId, status: 'active' },
      select: { course_id: true },
    }),
  ])
  return resolveScope(
    courses.map((c) => ({
      id: c.id,
      title: c.title,
      slug: c.slug,
      accessType: c.access_type,
      unlockLevel: c.unlock_level,
      unlockAfterDays: c.unlock_after_days,
    })),
    {
      memberLevel: computeLevel(profile?.points ?? 0),
      daysSinceJoined: daysSinceJoined(membership?.joined_at ?? null),
      enrolledCourseIds: new Set(enrollments.map((e) => e.course_id)),
      isAdmin: principal.isAdmin,
    },
    visibility,
  )
}
