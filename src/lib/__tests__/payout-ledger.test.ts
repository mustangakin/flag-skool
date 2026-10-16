import { describe, expect, test } from 'vitest'
import {
  MIN_PAYOUT_KOBO,
  PAYOUT_HOLD_DAYS,
  computeOwnerBalance,
  holdCutoff,
  ownerShareKobo,
  platformFeeKobo,
} from '../payouts/ledger'

const sums = (amountKobo: number, platformFeeKobo = 0, processingFeeKobo = 0) => ({
  amountKobo,
  platformFeeKobo,
  processingFeeKobo,
})
const noPayouts = { successKobo: 0, inFlightKobo: 0 }

describe('ownerShareKobo', () => {
  test('deducts the plan fee and the Paystack fee', () => {
    // ₦10,000 payment, 10% Basic fee, ₦250 Paystack fee → ₦8,750 to the owner.
    expect(ownerShareKobo(sums(1_000_000, 100_000, 25_000))).toBe(875_000)
  })

  test('never goes negative', () => {
    expect(ownerShareKobo(sums(100, 200, 50))).toBe(0)
  })
})

describe('platformFeeKobo', () => {
  test('rounds to whole kobo', () => {
    expect(platformFeeKobo(1_000_000, 10)).toBe(100_000)
    expect(platformFeeKobo(999_999, 2.9)).toBe(29_000) // 28999.97 → 29000
  })
})

describe('computeOwnerBalance', () => {
  test('only matured payments are available; the rest is on hold', () => {
    const b = computeOwnerBalance({ all: sums(300_000), matured: sums(100_000), payouts: noPayouts })
    expect(b.earnedKobo).toBe(300_000)
    expect(b.availableKobo).toBe(100_000)
    expect(b.onHoldKobo).toBe(200_000)
  })

  test('successful and in-flight payouts both reduce availability', () => {
    const b = computeOwnerBalance({
      all: sums(500_000),
      matured: sums(500_000),
      payouts: { successKobo: 200_000, inFlightKobo: 100_000 },
    })
    expect(b.availableKobo).toBe(200_000)
    expect(b.paidOutKobo).toBe(200_000)
    expect(b.inFlightKobo).toBe(100_000)
  })

  test('a fully paid-out balance is zero, never negative (double-pay guard)', () => {
    const b = computeOwnerBalance({
      all: sums(100_000),
      matured: sums(100_000),
      payouts: { successKobo: 100_000, inFlightKobo: 100_000 },
    })
    expect(b.availableKobo).toBe(0)
  })

  test('fees come off before the balance is computed', () => {
    const b = computeOwnerBalance({
      all: sums(1_000_000, 100_000, 25_000),
      matured: sums(1_000_000, 100_000, 25_000),
      payouts: noPayouts,
    })
    expect(b.availableKobo).toBe(875_000)
  })
})

describe('holdCutoff', () => {
  test('is PAYOUT_HOLD_DAYS before now', () => {
    const now = new Date('2026-10-07T12:00:00Z')
    expect(holdCutoff(now).toISOString()).toBe('2026-09-30T12:00:00.000Z')
    expect(PAYOUT_HOLD_DAYS).toBe(7)
  })
})

test('minimum payout is ₦1,000', () => {
  expect(MIN_PAYOUT_KOBO).toBe(100_000)
})
