import 'server-only'

import { prisma } from '@/lib/prisma'
import { resolveCourseLock, daysSinceJoined, type CourseLock } from '@/lib/course-access'
import type { AccessType } from '@/lib/validations/admin-course'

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

type LockableCourse = {
  id: string
  access_type: string
  unlock_level: number
  unlock_after_days: number | null
}

/**
 * Lock state for one course and one viewer — the same rules the classroom grid
 * uses. Course routes and saveProgress call this so a locked card can't be
 * opened by URL.
 */
export async function getCourseLockForViewer(
  course: LockableCourse,
  communityId: string,
  userId: string,
  memberLevel: number,
  isAdmin: boolean,
): Promise<CourseLock> {
  if (isAdmin) return { locked: false, reason: null }

  const [membership, enrollment] = await Promise.all([
    prisma.membership.findUnique({
      where: { community_id_user_id: { community_id: communityId, user_id: userId } },
      select: { joined_at: true },
    }),
    prisma.enrollment.findFirst({
      where: { user_id: userId, course_id: course.id },
      select: { id: true },
    }),
  ])

  return resolveCourseLock({
    accessType: course.access_type as AccessType,
    unlockLevel: course.unlock_level,
    unlockAfterDays: course.unlock_after_days,
    memberLevel,
    daysSinceJoined: daysSinceJoined(membership?.joined_at ?? null),
    isEnrolled: enrollment !== null,
    isAdmin,
  })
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
  const joinedDays = daysSinceJoined(membership?.joined_at ?? null)

  return Promise.all(
    courses.map(async (course) => {
      const [totalLessons, completedLessons] = await Promise.all([
        prisma.lesson.count({ where: { published: true, module: { course_id: course.id } } }),
        prisma.lessonProgress.count({
          where: {
            user_id: userId,
            completed: true,
            lesson: { published: true, module: { course_id: course.id } },
          },
        }),
      ])
      const progressPct = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0
      const accessType = course.access_type as AccessType

      const { locked, reason } = resolveCourseLock({
        accessType,
        unlockLevel: course.unlock_level,
        unlockAfterDays: course.unlock_after_days,
        memberLevel,
        daysSinceJoined: joinedDays,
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

/**
 * Full course (modules + lessons) for the classroom lesson view. Admins
 * (`includeDrafts`) also get draft courses and unpublished pages; members only
 * ever receive published ones.
 */
export async function getClassroomCourse(
  slug: string,
  communityId: string,
  options: { includeDrafts?: boolean } = {},
) {
  const includeDrafts = options.includeDrafts ?? false
  return prisma.course.findFirst({
    where: {
      slug,
      community_id: communityId,
      ...(includeDrafts ? {} : { status: 'published' as const }),
    },
    include: {
      modules: {
        orderBy: { sort_order: 'asc' },
        include: {
          lessons: {
            where: includeDrafts ? {} : { published: true },
            orderBy: { sort_order: 'asc' },
            include: { resources: { orderBy: { created_at: 'asc' } } },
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
