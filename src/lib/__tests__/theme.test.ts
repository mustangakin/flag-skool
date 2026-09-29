import { describe, expect, test } from 'vitest'
import { isTheme, resolveTheme, themeInitScript } from '../theme'

describe('isTheme', () => {
  test('accepts the three valid themes', () => {
    expect(isTheme('light')).toBe(true)
    expect(isTheme('dark')).toBe(true)
    expect(isTheme('system')).toBe(true)
  })

  test('rejects unknown values and non-strings', () => {
    expect(isTheme('blue')).toBe(false)
    expect(isTheme('')).toBe(false)
    expect(isTheme(null)).toBe(false)
    expect(isTheme(undefined)).toBe(false)
    expect(isTheme(42)).toBe(false)
  })
})

describe('resolveTheme', () => {
  test('returns the explicit preference regardless of system setting', () => {
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })

  test('system follows the OS preference', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
  })
})

describe('themeInitScript', () => {
  test('references the provided storage key and sets data-theme', () => {
    const script = themeInitScript('my-key')
    expect(script).toContain('my-key')
    expect(script).toContain('data-theme')
    expect(script).toContain('prefers-color-scheme: dark')
  })

  test('still applies the system theme when localStorage throws', () => {
    const run = new Function(
      'localStorage',
      'window',
      'document',
      themeInitScript(),
    )
    const attrs: Record<string, string> = {}
    const throwingStorage = {
      getItem: () => {
        throw new Error('SecurityError')
      },
    }
    const fakeWindow = { matchMedia: () => ({ matches: true }) }
    const fakeDocument = {
      documentElement: { setAttribute: (k: string, v: string) => { attrs[k] = v } },
    }
    run(throwingStorage, fakeWindow, fakeDocument)
    expect(attrs['data-theme']).toBe('dark')
  })

  test('is wrapped in a try/catch IIFE so it never throws at load', () => {
    const script = themeInitScript()
    expect(script.startsWith('(function()')).toBe(true)
    expect(script).toContain('try')
    expect(script).toContain('catch')
  })
})
