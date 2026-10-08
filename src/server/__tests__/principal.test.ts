import { describe, expect, test } from 'vitest'
import { evaluateAccess } from '@/server/principal'

describe('evaluateAccess', () => {
  test('an active member with no role is a plain member', () => {
    expect(evaluateAccess({ role: null, membershipStatus: 'active' })).toEqual({
      role: null,
      isMember: true,
      isAdmin: false,
      canModerate: false,
    })
  })

  test('the owner keeps control even without a membership row', () => {
    const access = evaluateAccess({ role: 'owner', membershipStatus: null })
    expect(access.isMember).toBe(true)
    expect(access.isAdmin).toBe(true)
  })

  test('staff powers lapse with the membership', () => {
    expect(evaluateAccess({ role: 'admin', membershipStatus: 'canceled' })).toEqual({
      role: null,
      isMember: false,
      isAdmin: false,
      canModerate: false,
    })
  })

  test('moderators moderate but are not admins', () => {
    const access = evaluateAccess({ role: 'moderator', membershipStatus: 'active' })
    expect(access.canModerate).toBe(true)
    expect(access.isAdmin).toBe(false)
  })
})
