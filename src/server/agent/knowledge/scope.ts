import { resolveCourseLock } from '@/lib/course-access'
import type { AccessType } from '@/lib/validations/admin-course'

/**
 * Which courses an answer may draw from. Pure: the caller loads the facts.
 *
 * - `private` answers (only the asker sees them) use the asker's own access.
 * - `public` answers are read by every member, so they only use courses a
 *   brand-new level-1 member could open. That keeps Co-Host from reciting a
 *   paid or level-locked course to someone who hasn't unlocked it.
 */
export type ScopeCourse = {
  id: string
  title: string
  slug: string
  accessType: string
  unlockLevel: number
  unlockAfterDays: number | null
}

export type ScopeViewer = {
  memberLevel: number
  daysSinceJoined: number | null
  enrolledCourseIds: Set<string>
  isAdmin: boolean
}

export type CourseScope = {
  allowedCourseIds: string[]
  locked: { id: string; title: string; slug: string; reason: string }[]
}

const NEWEST_MEMBER: ScopeViewer = {
  memberLevel: 1,
  daysSinceJoined: 0,
  enrolledCourseIds: new Set(),
  isAdmin: false,
}

export function resolveScope(
  courses: ScopeCourse[],
  viewer: ScopeViewer,
  visibility: 'private' | 'public',
): CourseScope {
  const v = visibility === 'public' ? NEWEST_MEMBER : viewer
  const scope: CourseScope = { allowedCourseIds: [], locked: [] }
  for (const c of courses) {
    const lock = resolveCourseLock({
      accessType: c.accessType as AccessType,
      unlockLevel: c.unlockLevel,
      unlockAfterDays: c.unlockAfterDays,
      memberLevel: v.memberLevel,
      daysSinceJoined: v.daysSinceJoined,
      isEnrolled: v.enrolledCourseIds.has(c.id),
      isAdmin: v.isAdmin,
    })
    if (lock.locked) {
      scope.locked.push({ id: c.id, title: c.title, slug: c.slug, reason: lock.reason ?? 'Locked' })
    } else {
      scope.allowedCourseIds.push(c.id)
    }
  }
  return scope
}
