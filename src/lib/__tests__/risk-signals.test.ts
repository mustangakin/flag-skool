import { describe, expect, test } from 'vitest'
import { HIGH_PRICE_KOBO, computeRiskSignals, namesMismatch, riskScore, type SignalInput } from '../platform/signals'

const now = new Date('2026-10-07T12:00:00Z')
const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000)

const clean: SignalInput = {
  createdAt: daysAgo(60),
  priceKobo: 500_000,
  discoveryListed: true,
  ownerName: 'Ada Obi',
  payoutAccountName: 'OBI ADA CHIOMA',
  activeMembers: 40,
  paidPayments: 30,
  contentCount: 25,
  ownerRecentCommunities: 1,
  endedMemberships: 3,
}

const keys = (input: SignalInput) => computeRiskSignals(input, now).map((s) => s.key)

describe('computeRiskSignals', () => {
  test('an established, active community has no signals', () => {
    expect(keys(clean)).toEqual([])
  })

  test('new + expensive', () => {
    expect(keys({ ...clean, createdAt: daysAgo(2), priceKobo: HIGH_PRICE_KOBO })).toContain('new_high_price')
  })

  test('taking money with nothing delivered', () => {
    expect(keys({ ...clean, contentCount: 0 })).toContain('paid_no_content')
    expect(keys({ ...clean, contentCount: 0, paidPayments: 0 })).not.toContain('paid_no_content')
  })

  test('owner creating many communities quickly', () => {
    expect(keys({ ...clean, ownerRecentCommunities: 3 })).toContain('owner_burst')
  })

  test('new, paid and listed in Discover', () => {
    expect(keys({ ...clean, createdAt: daysAgo(1) })).toContain('new_listed_paid')
  })

  test('high churn needs a minimum sample', () => {
    expect(keys({ ...clean, activeMembers: 2, endedMemberships: 3 })).toContain('high_churn')
    expect(keys({ ...clean, activeMembers: 1, endedMemberships: 2 })).not.toContain('high_churn')
  })
})

describe('namesMismatch', () => {
  test('shared name word = match, regardless of order/case', () => {
    expect(namesMismatch('Ada Obi', 'OBI ADA CHIOMA')).toBe(false)
  })

  test('no shared word = mismatch', () => {
    expect(namesMismatch('Ada Obi', 'Tunde Bakare')).toBe(true)
  })

  test('missing data is never a mismatch', () => {
    expect(namesMismatch(null, 'Tunde Bakare')).toBe(false)
    expect(namesMismatch('Ada Obi', null)).toBe(false)
  })
})

test('riskScore weights high signals over medium', () => {
  expect(riskScore([{ key: 'a', label: '', severity: 'high' }, { key: 'b', label: '', severity: 'medium' }])).toBe(4)
  expect(riskScore([])).toBe(0)
})
