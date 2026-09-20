import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { appUrl, BRAND_HOST } from '../app-url'

const original = process.env.NEXT_PUBLIC_APP_URL

beforeEach(() => {
  delete process.env.NEXT_PUBLIC_APP_URL
})

afterEach(() => {
  if (original === undefined) delete process.env.NEXT_PUBLIC_APP_URL
  else process.env.NEXT_PUBLIC_APP_URL = original
})

describe('appUrl', () => {
  test('uses NEXT_PUBLIC_APP_URL when set', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://flagskool.com'
    expect(appUrl()).toBe('https://flagskool.com')
  })

  test('strips trailing slashes so callback URLs never double up', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://flagskool.com/'
    expect(appUrl()).toBe('https://flagskool.com')
    process.env.NEXT_PUBLIC_APP_URL = 'https://flagskool.com///'
    expect(appUrl()).toBe('https://flagskool.com')
  })

  test('falls back to the dev origin when unset or empty', () => {
    expect(appUrl()).toBe('http://localhost:3000')
    process.env.NEXT_PUBLIC_APP_URL = ''
    expect(appUrl()).toBe('http://localhost:3000')
    process.env.NEXT_PUBLIC_APP_URL = '/'
    expect(appUrl()).toBe('http://localhost:3000')
  })

  test('the dev fallback is the port `next dev` serves on', () => {
    // Regression: robots/sitemap/metadataBase used to fall back to :3001 while
    // the Paystack callbacks used :3000, so dev payments left the running app.
    expect(appUrl()).toBe('http://localhost:3000')
  })
})

describe('BRAND_HOST', () => {
  test('is the domain we actually own', () => {
    expect(BRAND_HOST).toBe('flagskool.com')
  })
})
