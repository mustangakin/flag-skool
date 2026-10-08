import { describe, expect, it } from 'vitest'
import { safeRedirectPath } from '../safe-redirect'

describe('safeRedirectPath', () => {
  it('keeps a local path', () => {
    expect(safeRedirectPath('/reset-password')).toBe('/reset-password')
    expect(safeRedirectPath('/flag-skool/calendar?event=1')).toBe('/flag-skool/calendar?event=1')
  })

  it('falls back for absolute, protocol-relative and backslash URLs', () => {
    expect(safeRedirectPath('https://evil.com')).toBe('/discover')
    expect(safeRedirectPath('//evil.com')).toBe('/discover')
    expect(safeRedirectPath('/\\evil.com')).toBe('/discover')
  })

  it('falls back for missing values and honours a custom fallback', () => {
    expect(safeRedirectPath(null)).toBe('/discover')
    expect(safeRedirectPath(undefined, '/login')).toBe('/login')
  })

  it('rejects control characters and backslashes that browsers turn into //host', () => {
    expect(safeRedirectPath('/\t/evil.com')).toBe('/discover')
    expect(safeRedirectPath('/\n/evil.com')).toBe('/discover')
    expect(safeRedirectPath('/\\evil.com')).toBe('/discover')
    expect(safeRedirectPath('/oauth/consent?authorization_id=abc')).toBe('/oauth/consent?authorization_id=abc')
  })
})
