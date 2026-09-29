import { describe, expect, test } from 'vitest'
import { estimateMonthlyPayout } from '../plans'

describe('estimateMonthlyPayout', () => {
  test('subtracts the plan fee % and the plan price from gross membership revenue', () => {
    const ledger = estimateMonthlyPayout({ members: 40, priceKobo: 500_000, planId: 'basic' })
    expect(ledger.grossKobo).toBe(20_000_000) // ₦200,000
    expect(ledger.feeKobo).toBe(2_000_000) // 10% → ₦20,000
    expect(ledger.planKobo).toBe(990_000) // ₦9,900
    expect(ledger.keepKobo).toBe(17_010_000) // ₦170,100
  })

  test('uses the Pro fee rate and rounds the fee to whole kobo', () => {
    const ledger = estimateMonthlyPayout({ members: 3, priceKobo: 333_333, planId: 'pro' })
    expect(ledger.grossKobo).toBe(999_999)
    expect(ledger.feeKobo).toBe(29_000) // 2.9% of 999,999 = 28,999.97 → 29,000
    expect(ledger.keepKobo).toBe(999_999 - 29_000 - 9_900_000)
  })

  test('never reports negative members or prices', () => {
    const ledger = estimateMonthlyPayout({ members: -5, priceKobo: -100, planId: 'basic' })
    expect(ledger.grossKobo).toBe(0)
    expect(ledger.feeKobo).toBe(0)
  })
})
