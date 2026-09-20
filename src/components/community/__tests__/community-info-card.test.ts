import { describe, expect, test } from 'vitest'
import { displayHost } from '../community-info-card'

describe('displayHost', () => {
  test('uses the host from NEXT_PUBLIC_APP_URL', () => {
    expect(displayHost('https://flagskool.com')).toBe('flagskool.com')
    expect(displayHost('https://flag-skool.vercel.app')).toBe('flag-skool.vercel.app')
  })

  test('drops www and keeps a port', () => {
    expect(displayHost('https://www.flagskool.com/')).toBe('flagskool.com')
    expect(displayHost('http://localhost:3000')).toBe('localhost:3000')
  })

  test('falls back to the brand domain when unset or malformed', () => {
    expect(displayHost('')).toBe('flagskool.com')
    expect(displayHost('not a url')).toBe('flagskool.com')
  })
})
