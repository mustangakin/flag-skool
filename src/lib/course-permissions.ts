import 'server-only'

import { prisma } from '@/lib/prisma'
import { getCommunityAdminRole } from '@/lib/community'
import { hasRole } from '@/lib/community-roles'

/**
 * Whether a user may edit a course: its creator, or an admin/owner of the
 * course's community. Moderators moderate discussions, not the classroom.
 */
export async function canManageCourse(courseId: string, userId: string): Promise<boolean> {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { creator_id: true, community: { select: { id: true, owner_id: true } } },
  })
  if (!course) return false
  if (course.creator_id === userId) return true
  if (!course.community) return false
  return hasRole(await getCommunityAdminRole(course.community, userId), 'admin')
}
