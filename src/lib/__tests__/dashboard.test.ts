import { describe, expect, test, vi } from 'vitest'

vi.mock('@/lib/prisma', () => ({ prisma: {} }))
vi.mock('@/lib/community', () => ({ getUserCommunities: vi.fn(), mergeUserCommunities: vi.fn() }))

import { pickContinueCourse, summarizeProgress, type DashboardCourse } from '../dashboard'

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


function course(id: string, completedLessons: number, totalLessons: number): DashboardCourse {
  return {
    id,
    title: id,
    slug: id,
    thumbnailUrl: null,
    communitySlug: 'c',
    communityName: 'C',
    completedLessons,
    totalLessons,
    progressPct: totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0,
  }
}

describe('pickContinueCourse', () => {
  test('prefers the most recent course that is started but not finished', () => {
    const picked = pickContinueCourse([course('done', 3, 3), course('fresh', 0, 4), course('mid', 2, 5)])
    expect(picked?.id).toBe('mid')
  })

  test('falls back to a course not started yet', () => {
    expect(pickContinueCourse([course('done', 3, 3), course('fresh', 0, 4)])?.id).toBe('fresh')
  })

  test('returns null when every course is finished or empty', () => {
    expect(pickContinueCourse([course('done', 3, 3), course('empty', 0, 0)])).toBeNull()
    expect(pickContinueCourse([])).toBeNull()
  })
})
