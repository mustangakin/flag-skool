import { describe, expect, test } from 'vitest'
import { relativeFuture, relativeTime } from '../time'

const NOW = new Date('2026-07-22T12:00:00Z')

function ago(ms: number): Date {
  return new Date(NOW.getTime() - ms)
}

const SEC = 1000
const MIN = 60 * SEC
const HOUR = 60 * MIN
const DAY = 24 * HOUR

describe('relativeTime', () => {
  test('shows "now" for very recent times', () => {
    expect(relativeTime(ago(5 * SEC), NOW)).toBe('now')
  })

  test('shows minutes, hours, and days', () => {
    expect(relativeTime(ago(3 * MIN), NOW)).toBe('3m')
    expect(relativeTime(ago(5 * HOUR), NOW)).toBe('5h')
    expect(relativeTime(ago(2 * DAY), NOW)).toBe('2d')
  })

  test('shows month + day within the same year past a week', () => {
    expect(relativeTime(ago(10 * DAY), NOW)).toBe('Jul 12')
  })

  test("shows month + 'YY for a previous year", () => {
    expect(relativeTime(new Date('2025-05-03T12:00:00Z'), NOW)).toBe("May '25")
  })
})

describe('relativeFuture', () => {
  test('formats minutes, hours, and days ahead', () => {
    expect(relativeFuture(new Date(NOW.getTime() + 30 * MIN), NOW)).toBe('in 30 minutes')
    expect(relativeFuture(new Date(NOW.getTime() + 1 * HOUR), NOW)).toBe('in 1 hour')
    expect(relativeFuture(new Date(NOW.getTime() + 13 * HOUR), NOW)).toBe('in 13 hours')
    expect(relativeFuture(new Date(NOW.getTime() + 2 * DAY), NOW)).toBe('in 2 days')
  })

  test('returns "now" for past or present times', () => {
    expect(relativeFuture(new Date(NOW.getTime() - 5 * MIN), NOW)).toBe('now')
  })
})
