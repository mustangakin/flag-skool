import { describe, expect, it } from 'vitest'
import { resolveCourseLock, daysSinceJoined, type CourseLockInput } from '@/lib/course-access'

const base: CourseLockInput = {
  accessType: 'open',
  unlockLevel: 1,
  unlockAfterDays: null,
  memberLevel: 1,
  daysSinceJoined: 0,
  isEnrolled: false,
  isAdmin: false,
}

describe('resolveCourseLock', () => {
  it('leaves open courses unlocked', () => {
    expect(resolveCourseLock(base)).toEqual({ locked: false, reason: null })
  })

  it('locks level courses below the unlock level', () => {
    const res = resolveCourseLock({ ...base, accessType: 'level', unlockLevel: 3, memberLevel: 2 })
    expect(res).toEqual({ locked: true, reason: 'Unlocks at level 3' })
  })

  it('unlocks level courses at the unlock level', () => {
    const res = resolveCourseLock({ ...base, accessType: 'level', unlockLevel: 3, memberLevel: 3 })
    expect(res.locked).toBe(false)
  })

  it('locks buy courses until the member is enrolled', () => {
    expect(resolveCourseLock({ ...base, accessType: 'buy' })).toEqual({
      locked: true,
      reason: 'Purchase to unlock',
    })
    expect(resolveCourseLock({ ...base, accessType: 'buy', isEnrolled: true }).locked).toBe(false)
  })

  it('locks time courses until enough days have passed', () => {
    const early = resolveCourseLock({ ...base, accessType: 'time', unlockAfterDays: 7, daysSinceJoined: 6 })
    expect(early).toEqual({ locked: true, reason: 'Unlocks in 1 day' })
    const later = resolveCourseLock({ ...base, accessType: 'time', unlockAfterDays: 7, daysSinceJoined: 7 })
    expect(later.locked).toBe(false)
  })

  it('locks time courses for non-members with no join date', () => {
    const res = resolveCourseLock({ ...base, accessType: 'time', unlockAfterDays: 7, daysSinceJoined: null })
    expect(res).toEqual({ locked: true, reason: 'Unlocks in 7 days' })
  })

  it('locks private courses unless enrolled', () => {
    expect(resolveCourseLock({ ...base, accessType: 'private' })).toEqual({ locked: true, reason: 'Invite only' })
    expect(resolveCourseLock({ ...base, accessType: 'private', isEnrolled: true }).locked).toBe(false)
  })

  it('never locks a course for admins', () => {
    for (const accessType of ['level', 'buy', 'time', 'private'] as const) {
      const res = resolveCourseLock({ ...base, accessType, unlockLevel: 9, unlockAfterDays: 365, isAdmin: true })
      expect(res.locked).toBe(false)
    }
  })

  it('treats an unknown access type as open', () => {
    const res = resolveCourseLock({ ...base, accessType: 'mystery' as CourseLockInput['accessType'] })
    expect(res.locked).toBe(false)
  })
})

describe('daysSinceJoined', () => {
  it('returns null without a join date', () => {
    expect(daysSinceJoined(null)).toBeNull()
  })

  it('counts whole days', () => {
    const now = new Date('2026-09-26T12:00:00Z')
    expect(daysSinceJoined(new Date('2026-09-19T13:00:00Z'), now)).toBe(6)
    expect(daysSinceJoined(new Date('2026-09-19T12:00:00Z'), now)).toBe(7)
  })
})
