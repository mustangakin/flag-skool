import { describe, expect, test } from 'vitest'
import { isRecentRecovery, RECOVERY_WINDOW_SECONDS } from '../password-recovery'

const NOW = 1_790_000_000

describe('isRecentRecovery', () => {
  test('accepts a session that came from a reset link just now', () => {
    expect(isRecentRecovery([{ method: 'recovery', timestamp: NOW - 60 }], NOW)).toBe(true)
  })

  test('rejects an ordinary sign-in, so a signed-in session cannot skip the current password', () => {
    expect(isRecentRecovery([{ method: 'password', timestamp: NOW - 60 }], NOW)).toBe(false)
    expect(isRecentRecovery([{ method: 'oauth', timestamp: NOW }], NOW)).toBe(false)
  })

  test('rejects a reset link used longer ago than the window', () => {
    const stale = NOW - RECOVERY_WINDOW_SECONDS - 1
    expect(isRecentRecovery([{ method: 'recovery', timestamp: stale }], NOW)).toBe(false)
  })

  test('rejects missing or string-only claims, which carry no timestamp', () => {
    expect(isRecentRecovery(undefined, NOW)).toBe(false)
    expect(isRecentRecovery([], NOW)).toBe(false)
    expect(isRecentRecovery(['recovery'], NOW)).toBe(false)
  })
})
