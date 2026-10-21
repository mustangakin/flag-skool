import { describe, expect, test } from 'vitest'
import {
  canAcceptNewMembers,
  canDisbursePayouts,
  isCommunityRemoved,
  isModeratable,
} from '../community-status'
import { payoutBlockedReason } from '../platform/payout-eligibility'

describe('community status rules', () => {
  test('only active communities with open doors take new members', () => {
    expect(canAcceptNewMembers({ status: 'active', doors_open: true })).toBe(true)
    expect(canAcceptNewMembers({ status: 'active', doors_open: false })).toBe(false)
    expect(canAcceptNewMembers({ status: 'flagged', doors_open: true })).toBe(false)
    expect(canAcceptNewMembers({ status: 'removed', doors_open: true })).toBe(false)
  })

  test('payouts freeze when flagged or removed', () => {
    expect(canDisbursePayouts({ status: 'active' })).toBe(true)
    expect(canDisbursePayouts({ status: 'flagged' })).toBe(false)
    expect(canDisbursePayouts({ status: 'removed' })).toBe(false)
  })

  test('removed is detected', () => {
    expect(isCommunityRemoved({ status: 'removed' })).toBe(true)
    expect(isCommunityRemoved({ status: 'flagged' })).toBe(false)
  })

  test("the platform's own communities can't be moderated", () => {
    expect(isModeratable({ status: 'active', is_platform_owned: true })).toBe(false)
    expect(isModeratable({ status: 'active', is_platform_owned: false })).toBe(true)
  })
})

describe('payoutBlockedReason', () => {
  test('explains each blocker in priority order', () => {
    expect(payoutBlockedReason({ status: 'flagged', hasPayoutBank: true, availableKobo: 500_000 })).toMatch(/Frozen/)
    expect(payoutBlockedReason({ status: 'active', hasPayoutBank: false, availableKobo: 500_000 })).toMatch(/bank/)
    expect(payoutBlockedReason({ status: 'active', hasPayoutBank: true, availableKobo: 50_000 })).toMatch(/minimum/)
    expect(payoutBlockedReason({ status: 'active', hasPayoutBank: true, availableKobo: 500_000 })).toBeNull()
  })
})
