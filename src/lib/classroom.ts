import 'server-only'

import { prisma } from '@/lib/prisma'
import { canAccessCourse } from '@/lib/gamification'

export { canAccessCourse }

export type ClassroomCourseCard = {
  id: string
  title: string
  slug: string
  description: string
  thumbnailUrl: string | null
  unlockLevel: number
  locked: boolean
  totalLessons: number
  completedLessons: number
  progressPct: number
}

/** Published courses in the community with per-member progress and lock state. */
export async function getClassroomCourses(
  communityId: string,
  userId: string,
  memberLevel: number,
): Promise<ClassroomCourseCard[]> {
  const courses = await prisma.course.findMany({
    where: { community_id: communityId, status: 'published' },
    orderBy: [{ sort_order: 'asc' }, { created_at: 'asc' }],
    select: {
      id: true,
      title: true,
      slug: true,
      description: true,
      thumbnail_url: true,
      unlock_level: true,
    },
  })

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

      return {
        id: course.id,
        title: course.title,
        slug: course.slug,
        description: course.description,
        thumbnailUrl: course.thumbnail_url,
        unlockLevel: course.unlock_level,
        locked: !canAccessCourse(memberLevel, course.unlock_level),
        totalLessons,
        completedLessons,
        progressPct,
      }
    }),
  )
}

/** Full course (modules + lessons) for the classroom lesson view. */
export async function getClassroomCourse(slug: string, communityId: string) {
  return prisma.course.findFirst({
    where: { slug, community_id: communityId, status: 'published' },
    include: {
      modules: {
        orderBy: { sort_order: 'asc' },
        include: { lessons: { orderBy: { sort_order: 'asc' } } },
      },
    },
  })
}
