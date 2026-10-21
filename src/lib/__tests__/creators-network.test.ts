import { describe, expect, test } from 'vitest'
import { networkMembershipAction, qualifiesForCreatorsNetwork } from '../creators-network'

describe('qualifiesForCreatorsNetwork', () => {
  test('only community owners qualify', () => {
    expect(qualifiesForCreatorsNetwork(['owner'])).toBe(true)
    expect(qualifiesForCreatorsNetwork(['admin', 'owner'])).toBe(true)
  })

  test('admins, moderators and plain members do not', () => {
    expect(qualifiesForCreatorsNetwork(['admin'])).toBe(false)
    expect(qualifiesForCreatorsNetwork(['moderator', 'admin'])).toBe(false)
    expect(qualifiesForCreatorsNetwork([])).toBe(false)
  })
})

describe('networkMembershipAction', () => {
  test('a new creator is added', () => {
    expect(networkMembershipAction({ qualifies: true, existingStatus: null })).toBe('create')
  })

  test('adding is idempotent (second community, re-runs)', () => {
    expect(networkMembershipAction({ qualifies: true, existingStatus: 'active' })).toBe('none')
  })

  test('someone auto-removed earlier is brought back when they qualify again', () => {
    expect(networkMembershipAction({ qualifies: true, existingStatus: 'expired' })).toBe('reactivate')
  })

  test('a staff removal (canceled) is never undone automatically', () => {
    expect(networkMembershipAction({ qualifies: true, existingStatus: 'canceled' })).toBe('none')
  })

  test('losing every qualifying community removes access', () => {
    expect(networkMembershipAction({ qualifies: false, existingStatus: 'active' })).toBe('remove')
    expect(networkMembershipAction({ qualifies: false, existingStatus: null })).toBe('none')
    expect(networkMembershipAction({ qualifies: false, existingStatus: 'canceled' })).toBe('none')
  })
})
