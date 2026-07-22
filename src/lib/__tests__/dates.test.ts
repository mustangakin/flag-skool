import { describe, expect, test } from 'vitest'
import { dayKeyInTz, monthGrid, dayKeyUtc } from '../dates'

describe('dayKeyInTz', () => {
  test('buckets a late-night UTC time into the next day in a positive-offset zone', () => {
    // 23:30 UTC on Jul 21 is 00:30 Jul 22 in Lagos (UTC+1).
    const d = new Date('2026-07-21T23:30:00Z')
    expect(dayKeyInTz(d, 'Africa/Lagos')).toBe('2026-07-22')
    expect(dayKeyInTz(d, 'UTC')).toBe('2026-07-21')
  })

  test('buckets an early-morning UTC time into the previous day in a negative-offset zone', () => {
    // 02:00 UTC on Jul 22 is 22:00 Jul 21 in New York (UTC-4 in summer).
    const d = new Date('2026-07-22T02:00:00Z')
    expect(dayKeyInTz(d, 'America/New_York')).toBe('2026-07-21')
  })
})

describe('monthGrid', () => {
  test('returns a 6-week (42 cell) Monday-first grid', () => {
    const cells = monthGrid(2026, 6) // July 2026
    expect(cells).toHaveLength(42)
  })

  test('marks in-month days and includes all days of the month', () => {
    const cells = monthGrid(2026, 6)
    const inMonth = cells.filter((c) => c.inMonth)
    expect(inMonth).toHaveLength(31) // July has 31 days
    expect(inMonth[0].dayOfMonth).toBe(1)
    expect(inMonth[inMonth.length - 1].dayOfMonth).toBe(31)
  })

  test('cell keys are stable YYYY-MM-DD strings', () => {
    const cells = monthGrid(2026, 6)
    const july1 = cells.find((c) => c.inMonth && c.dayOfMonth === 1)
    expect(july1?.key).toBe('2026-07-01')
    expect(dayKeyUtc(july1!.date)).toBe('2026-07-01')
  })
})
