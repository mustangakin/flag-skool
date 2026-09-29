import { canAccessCourse } from '@/lib/gamification'
import type { AccessType } from '@/lib/validations/admin-course'

const MS_PER_DAY = 86_400_000

export type CourseLockInput = {
  accessType: AccessType
  unlockLevel: number
  unlockAfterDays: number | null
  memberLevel: number
  daysSinceJoined: number | null
  isEnrolled: boolean
  isAdmin: boolean
}

export type CourseLock = { locked: boolean; reason: string | null }

/** Whole days since a member joined, or null when they have no membership. */
export function daysSinceJoined(joinedAt: Date | null, now: Date = new Date()): number | null {
  if (!joinedAt) return null
  return Math.floor((now.getTime() - joinedAt.getTime()) / MS_PER_DAY)
}

/**
 * Whether a course is locked for this member, and why. Admins and enrolled
 * members (buy/private grants) never lock. Shared by the classroom grid, the
 * course routes and saveProgress so the three can't drift apart.
 */
export function resolveCourseLock(a: CourseLockInput): CourseLock {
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
