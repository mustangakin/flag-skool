import { describe, expect, test } from 'vitest'
import { assignableRolesFor, can, canAssignRole, hasRole, type CommunityRole } from '../community-roles'

describe('hasRole', () => {
  test('ranks owner above admin above moderator', () => {
    expect(hasRole('owner', 'admin')).toBe(true)
    expect(hasRole('admin', 'moderator')).toBe(true)
    expect(hasRole('moderator', 'admin')).toBe(false)
    expect(hasRole('admin', 'owner')).toBe(false)
  })

  test('members (no role) have nothing', () => {
    expect(hasRole(null, 'moderator')).toBe(false)
    expect(hasRole(undefined, 'moderator')).toBe(false)
  })
})

describe('can', () => {
  const matrix: [CommunityRole | null, Record<string, boolean>][] = [
    ['owner', { moderate: true, manage: true, manageMoney: true, manageAdmins: true, transferOwnership: true }],
    ['admin', { moderate: true, manage: true, manageMoney: false, manageAdmins: false, transferOwnership: false }],
    ['moderator', { moderate: true, manage: false, manageMoney: false, manageAdmins: false, transferOwnership: false }],
    [null, { moderate: false, manage: false, manageMoney: false, manageAdmins: false, transferOwnership: false }],
  ]

  test.each(matrix)('%s permissions', (role, expected) => {
    for (const [permission, allowed] of Object.entries(expected)) {
      expect(can(role, permission as Parameters<typeof can>[1])).toBe(allowed)
    }
  })
})

describe('canAssignRole', () => {
  const base = { actorId: 'actor', targetId: 'target' }

  test('owner can promote a member to admin or moderator', () => {
    expect(canAssignRole({ ...base, actorRole: 'owner', targetRole: null, nextRole: 'admin' }).ok).toBe(true)
    expect(canAssignRole({ ...base, actorRole: 'owner', targetRole: null, nextRole: 'moderator' }).ok).toBe(true)
  })

  test('owner can demote or remove an admin', () => {
    expect(canAssignRole({ ...base, actorRole: 'owner', targetRole: 'admin', nextRole: 'moderator' }).ok).toBe(true)
    expect(canAssignRole({ ...base, actorRole: 'owner', targetRole: 'admin', nextRole: 'member' }).ok).toBe(true)
  })

  test('admin can appoint admins and moderators', () => {
    expect(canAssignRole({ ...base, actorRole: 'admin', targetRole: null, nextRole: 'admin' }).ok).toBe(true)
    expect(canAssignRole({ ...base, actorRole: 'admin', targetRole: 'moderator', nextRole: 'admin' }).ok).toBe(true)
    expect(canAssignRole({ ...base, actorRole: 'admin', targetRole: 'moderator', nextRole: 'member' }).ok).toBe(true)
  })

  test('admin cannot demote or remove another admin', () => {
    expect(canAssignRole({ ...base, actorRole: 'admin', targetRole: 'admin', nextRole: 'moderator' }).ok).toBe(false)
    expect(canAssignRole({ ...base, actorRole: 'admin', targetRole: 'admin', nextRole: 'member' }).ok).toBe(false)
  })

  test('nobody can change the owner’s role', () => {
    expect(canAssignRole({ ...base, actorRole: 'admin', targetRole: 'owner', nextRole: 'member' }).ok).toBe(false)
    expect(canAssignRole({ ...base, actorRole: 'owner', targetRole: 'owner', nextRole: 'admin' }).ok).toBe(false)
  })

  test('nobody can change their own role', () => {
    const self = { actorId: 'me', targetId: 'me' }
    expect(canAssignRole({ ...self, actorRole: 'admin', targetRole: 'admin', nextRole: 'member' }).ok).toBe(false)
  })

  test('moderators and members cannot assign roles', () => {
    expect(canAssignRole({ ...base, actorRole: 'moderator', targetRole: null, nextRole: 'moderator' }).ok).toBe(false)
    expect(canAssignRole({ ...base, actorRole: null, targetRole: null, nextRole: 'admin' }).ok).toBe(false)
  })

  test('rejects a no-op change', () => {
    const res = canAssignRole({ ...base, actorRole: 'owner', targetRole: 'moderator', nextRole: 'moderator' })
    expect(res.ok).toBe(false)
  })
})

describe('assignableRolesFor', () => {
  test('menu options per actor/target', () => {
    const base = { actorId: 'a', targetId: 't' }
    expect(assignableRolesFor({ ...base, actorRole: 'owner', targetRole: 'admin' })).toEqual(['moderator', 'member'])
    expect(assignableRolesFor({ ...base, actorRole: 'admin', targetRole: null })).toEqual(['admin', 'moderator'])
    expect(assignableRolesFor({ ...base, actorRole: 'admin', targetRole: 'admin' })).toEqual([])
    expect(assignableRolesFor({ ...base, actorRole: 'moderator', targetRole: null })).toEqual([])
  })
})
