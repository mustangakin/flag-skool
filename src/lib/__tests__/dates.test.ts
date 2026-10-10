import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { dayKeyInTz, monthGrid, dayKeyUtc, formatDayDivider } from '../dates'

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

describe('formatDayDivider', () => {
  const tz = 'UTC'

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-09-23T12:00:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  test('labels a message from today as "Today"', () => {
    expect(formatDayDivider(new Date('2026-09-23T05:00:00.000Z'), tz)).toBe('Today')
  })

  test('labels a message from yesterday as "Yesterday"', () => {
    expect(formatDayDivider(new Date('2026-09-22T23:00:00.000Z'), tz)).toBe('Yesterday')
  })

  test('older messages in the current year get a weekday + month + day, no year', () => {
    expect(formatDayDivider(new Date('2026-07-22T12:00:00.000Z'), tz)).toBe('Wednesday, July 22')
  })

  test('older messages from a past year include the year', () => {
    expect(formatDayDivider(new Date('2025-07-22T12:00:00.000Z'), tz)).toBe('Tuesday, July 22, 2025')
  })

  test('buckets by the given timezone, not UTC', () => {
    // 2026-09-23 23:30 UTC is already 2026-09-24 in a +1 zone — "today" there, not "yesterday".
    vi.setSystemTime(new Date('2026-09-24T00:30:00.000Z'))
    expect(formatDayDivider(new Date('2026-09-23T23:30:00.000Z'), 'Africa/Lagos')).toBe('Today')
  })
})
