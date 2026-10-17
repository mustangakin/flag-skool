import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { appUrl, authConfirmUrl, BRAND_HOST, displayHost } from '../app-url'

const ENV_KEYS = ['NEXT_PUBLIC_APP_URL', 'VERCEL_ENV', 'VERCEL_URL', 'VERCEL_PROJECT_PRODUCTION_URL'] as const
const original = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]))

beforeEach(() => {
  for (const k of ENV_KEYS) delete process.env[k]
})

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (original[k] === undefined) delete process.env[k]
    else process.env[k] = original[k]
  }
})

describe('appUrl', () => {
  test('uses NEXT_PUBLIC_APP_URL when set', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://flagskool.com'
    process.env.VERCEL_ENV = 'production'
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'other.example.com'
    expect(appUrl()).toBe('https://flagskool.com')
  })

  test('strips trailing slashes so callback URLs never double up', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://flagskool.com/'
    expect(appUrl()).toBe('https://flagskool.com')
    process.env.NEXT_PUBLIC_APP_URL = 'https://flagskool.com///'
    expect(appUrl()).toBe('https://flagskool.com')
  })

  test('ignores a localhost value on a Vercel deploy', () => {
    // Regression: Production had NEXT_PUBLIC_APP_URL set to the literal
    // http://localhost:3000, so robots.txt advertised localhost and Paystack
    // callbacks sent real payers to their own machine. A localhost value is
    // never right on a deployment, so Vercel's own host wins.
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    process.env.VERCEL_ENV = 'production'
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'flagskool.com'
    expect(appUrl()).toBe('https://flagskool.com')
  })

  test('ignores a 127.0.0.1 value on a Vercel preview deploy', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'http://127.0.0.1:3000'
    process.env.VERCEL_ENV = 'preview'
    process.env.VERCEL_URL = 'flag-skool-abc123.vercel.app'
    expect(appUrl()).toBe('https://flag-skool-abc123.vercel.app')
  })

  test('keeps a localhost value locally, where it is correct', () => {
    // No Vercel host means this is a dev machine; localhost is what we want.
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3001'
    expect(appUrl()).toBe('http://localhost:3001')
  })

  test('on a Vercel production deploy without the env var, uses the production domain', () => {
    // Regression: prod had no NEXT_PUBLIC_APP_URL, so robots.txt, metadata and
    // Paystack callbacks all pointed at http://localhost:3000.
    process.env.VERCEL_ENV = 'production'
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'www.flagskool.com'
    process.env.VERCEL_URL = 'flag-skool-abc123.vercel.app'
    expect(appUrl()).toBe('https://www.flagskool.com')
  })

  test('on a Vercel production deploy with no production domain, uses the deployment URL', () => {
    process.env.VERCEL_ENV = 'production'
    process.env.VERCEL_URL = 'flag-skool-abc123.vercel.app'
    expect(appUrl()).toBe('https://flag-skool-abc123.vercel.app')
  })

  test('on a Vercel preview deploy, uses that deployment URL', () => {
    process.env.VERCEL_ENV = 'preview'
    process.env.VERCEL_URL = 'flag-skool-abc123.vercel.app'
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'www.flagskool.com'
    expect(appUrl()).toBe('https://flag-skool-abc123.vercel.app')
  })

  test('falls back to the dev origin locally when nothing is set', () => {
    expect(appUrl()).toBe('http://localhost:3000')
    process.env.NEXT_PUBLIC_APP_URL = ''
    expect(appUrl()).toBe('http://localhost:3000')
    process.env.NEXT_PUBLIC_APP_URL = '/'
    expect(appUrl()).toBe('http://localhost:3000')
  })
})

describe('displayHost', () => {
  test('shows the host the app is served on, without www', () => {
    expect(displayHost('https://flagskool.com')).toBe('flagskool.com')
    expect(displayHost('https://www.flagskool.com/')).toBe('flagskool.com')
    expect(displayHost('https://flag-skool.vercel.app')).toBe('flag-skool.vercel.app')
  })

  test('never shows a localhost address to members', () => {
    expect(displayHost('http://localhost:3000')).toBe(BRAND_HOST)
    expect(displayHost('http://localhost:3001')).toBe(BRAND_HOST)
    expect(displayHost('http://127.0.0.1:3001')).toBe(BRAND_HOST)
  })

  test('falls back to the brand domain when malformed', () => {
    expect(displayHost('')).toBe(BRAND_HOST)
    expect(displayHost('not a url')).toBe(BRAND_HOST)
  })

  test('defaults to the app URL', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://flag-skool.vercel.app'
    expect(displayHost()).toBe('flag-skool.vercel.app')
  })
})

describe('BRAND_HOST', () => {
  test('is the domain we actually own', () => {
    expect(BRAND_HOST).toBe('flagskool.com')
  })
})

describe('authConfirmUrl', () => {
  test('sends the email link back to where the user started', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://www.flagskool.com'
    expect(authConfirmUrl('/flag-skool/about?x=1')).toBe(
      'https://www.flagskool.com/auth/confirm?next=%2Fflag-skool%2Fabout%3Fx%3D1',
    )
  })

  test('drops off-site destinations and falls back to Discover', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://www.flagskool.com'
    expect(authConfirmUrl('https://evil.example')).toBe('https://www.flagskool.com/auth/confirm?next=%2Fdiscover')
    expect(authConfirmUrl(null)).toBe('https://www.flagskool.com/auth/confirm?next=%2Fdiscover')
  })
})
