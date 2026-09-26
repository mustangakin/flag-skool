import 'server-only'

import { prisma } from '@/lib/prisma'
import { canAccessCourse } from '@/lib/gamification'
import type { AccessType } from '@/lib/validations/admin-course'

export { canAccessCourse }

export type ClassroomCourseCard = {
  id: string
  title: string
  slug: string
  description: string
  thumbnailUrl: string | null
  unlockLevel: number
  accessType: AccessType
  priceNgn: number
  unlockAfterDays: number | null
  status: string
  locked: boolean
  lockReason: string | null
  totalLessons: number
  completedLessons: number
  progressPct: number
}

type AccessArgs = {
  accessType: AccessType
  unlockLevel: number
  unlockAfterDays: number | null
  memberLevel: number
  daysSinceJoined: number | null
  isEnrolled: boolean
  isAdmin: boolean
}

/** Resolve whether a course is locked for this member, and why. Admins never lock. */
function resolveLock(a: AccessArgs): { locked: boolean; reason: string | null } {
  if (a.isAdmin || a.isEnrolled) return { locked: false, reason: null }

  switch (a.accessType) {
    case 'level':
      return canAccessCourse(a.memberLevel, a.unlockLevel)
        ? { locked: false, reason: null }
        : { locked: true, reason: `Unlocks at level ${a.unlockLevel}` }
    case 'buy':
      return { locked: true, reason: 'Purchase to unlock' }
    case 'time': {
      const days = a.unlockAfterDays ?? 0
      if (a.daysSinceJoined !== null && a.daysSinceJoined >= days) {
        return { locked: false, reason: null }
      }
      const left = days - (a.daysSinceJoined ?? 0)
      return { locked: true, reason: `Unlocks in ${left} day${left === 1 ? '' : 's'}` }
    }
    case 'private':
      return { locked: true, reason: 'Invite only' }
    case 'open':
    default:
      return { locked: false, reason: null }
  }
}

/**
 * Courses in the community with per-member progress and lock state.
 * Admins additionally see drafts so they can manage them inline.
 */
export async function getClassroomCourses(
  communityId: string,
  userId: string,
  memberLevel: number,
  options: { isAdmin?: boolean } = {},
): Promise<ClassroomCourseCard[]> {
  const isAdmin = options.isAdmin ?? false

  const [courses, membership, enrollments] = await Promise.all([
    prisma.course.findMany({
      where: {
        community_id: communityId,
        ...(isAdmin ? {} : { status: 'published' }),
      },
      orderBy: [{ sort_order: 'asc' }, { created_at: 'asc' }],
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        thumbnail_url: true,
        unlock_level: true,
        access_type: true,
        price_ngn: true,
        unlock_after_days: true,
        status: true,
      },
    }),
    prisma.membership.findUnique({
      where: { community_id_user_id: { community_id: communityId, user_id: userId } },
      select: { joined_at: true },
    }),
    prisma.enrollment.findMany({ where: { user_id: userId }, select: { course_id: true } }),
  ])

  const enrolled = new Set(enrollments.map((e) => e.course_id))
  const daysSinceJoined = membership
    ? Math.floor((Date.now() - membership.joined_at.getTime()) / 86_400_000)
    : null

  return Promise.all(
    courses.map(async (course) => {
      const [totalLessons, completedLessons] = await Promise.all([
        prisma.lesson.count({ where: { module: { course_id: course.id } } }),
        prisma.lessonProgress.count({
          where: {
            user_id: userId,
            completed: true,
            lesson: { module: { course_id: course.id } },
          },
        }),
      ])
      const progressPct = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0
      const accessType = course.access_type as AccessType

      const { locked, reason } = resolveLock({
        accessType,
        unlockLevel: course.unlock_level,
        unlockAfterDays: course.unlock_after_days,
        memberLevel,
        daysSinceJoined,
        isEnrolled: enrolled.has(course.id),
        isAdmin,
      })

      return {
        id: course.id,
        title: course.title,
        slug: course.slug,
        description: course.description,
        thumbnailUrl: course.thumbnail_url,
        unlockLevel: course.unlock_level,
        accessType,
        priceNgn: course.price_ngn,
        unlockAfterDays: course.unlock_after_days,
        status: course.status,
        locked,
        lockReason: reason,
        totalLessons,
        completedLessons,
        progressPct,
      }
    }),
  )
}

/** Full course (modules + lessons) for the classroom lesson view. */
export async function getClassroomCourse(
  slug: string,
  communityId: string,
  options: { includeDrafts?: boolean } = {},
) {
  return prisma.course.findFirst({
    where: {
      slug,
      community_id: communityId,
      // Admins see drafts in the classroom grid, so they must be able to open them.
      ...(options.includeDrafts ? {} : { status: 'published' as const }),
    },
    include: {
      modules: {
        orderBy: { sort_order: 'asc' },
        include: {
          lessons: {
            orderBy: { sort_order: 'asc' },
            include: { resources: true },
          },
        },
      },
    },
  })
}

/** Full course for the admin editor — drafts included, community-scoped. */
export async function getEditableCourse(slug: string, communityId: string) {
  return prisma.course.findFirst({
    where: { slug, community_id: communityId },
    include: {
      modules: {
        orderBy: { sort_order: 'asc' },
        include: {
          lessons: {
            orderBy: { sort_order: 'asc' },
            include: { resources: true },
          },
        },
      },
    },
  })
}

/** Published courses that open at a member level, for the points explainer. */
export async function getLevelLockedCourses(communityId: string) {
  const courses = await prisma.course.findMany({
    where: { community_id: communityId, status: 'published', access_type: 'level', unlock_level: { gt: 1 } },
    orderBy: [{ unlock_level: 'asc' }, { sort_order: 'asc' }],
    select: { title: true, unlock_level: true },
  })
  return courses.map((c) => ({ title: c.title, unlockLevel: c.unlock_level }))
}
