import { describe, expect, test, vi } from 'vitest'

vi.mock('@/lib/prisma', () => ({ prisma: {} }))
vi.mock('@/lib/community', () => ({ getUserCommunities: vi.fn(), mergeUserCommunities: vi.fn() }))

import { excerpt, summarizeProgress } from '../dashboard'

describe('summarizeProgress', () => {
  test('counts completed lessons and rounds the percentage', () => {
    expect(summarizeProgress(['a', 'b', 'c'], new Set(['a']))).toEqual({ completed: 1, total: 3, pct: 33 })
    expect(summarizeProgress(['a', 'b'], new Set(['a', 'b']))).toEqual({ completed: 2, total: 2, pct: 100 })
  })

  test('ignores completions from other courses', () => {
    expect(summarizeProgress(['a', 'b'], new Set(['x', 'y', 'a']))).toEqual({ completed: 1, total: 2, pct: 50 })
  })

  test('a course with no lessons is 0%, not NaN', () => {
    expect(summarizeProgress([], new Set(['a']))).toEqual({ completed: 0, total: 0, pct: 0 })
  })
})

describe('excerpt', () => {
  test('flattens whitespace', () => {
    expect(excerpt('Hello\n\n  world')).toBe('Hello world')
  })

  test('truncates long bodies with an ellipsis', () => {
    const out = excerpt('word '.repeat(100), 20)
    expect(out.length).toBeLessThanOrEqual(20)
    expect(out.endsWith('…')).toBe(true)
  })
})
