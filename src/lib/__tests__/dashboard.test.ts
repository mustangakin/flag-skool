import { describe, expect, test, vi } from 'vitest'

vi.mock('@/lib/prisma', () => ({ prisma: {} }))
vi.mock('@/lib/community', () => ({ getUserCommunities: vi.fn(), mergeUserCommunities: vi.fn() }))

import { summarizeProgress } from '../dashboard'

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

