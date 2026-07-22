import { describe, expect, test } from 'vitest'
import {
  LEVEL_THRESHOLDS,
  MAX_LEVEL,
  canAccessCourse,
  computeLevel,
  levelProgress,
  pointsToNextLevel,
} from '../gamification'

describe('computeLevel', () => {
  test('starts at level 1 with zero or negative points', () => {
    expect(computeLevel(0)).toBe(1)
    expect(computeLevel(-10)).toBe(1)
    expect(computeLevel(4)).toBe(1)
  })

  test('crosses each threshold exactly', () => {
    expect(computeLevel(5)).toBe(2)
    expect(computeLevel(20)).toBe(3)
    expect(computeLevel(65)).toBe(4)
    expect(computeLevel(155)).toBe(5)
    expect(computeLevel(515)).toBe(6)
    expect(computeLevel(2015)).toBe(7)
    expect(computeLevel(8015)).toBe(8)
    expect(computeLevel(33015)).toBe(9)
  })

  test('stays just below the next threshold', () => {
    expect(computeLevel(19)).toBe(2)
    expect(computeLevel(514)).toBe(5)
  })

  test('caps at MAX_LEVEL for very large totals', () => {
    expect(computeLevel(1_000_000)).toBe(MAX_LEVEL)
  })
})

describe('pointsToNextLevel', () => {
  test('reports the gap to the next threshold', () => {
    expect(pointsToNextLevel(0)).toBe(5)
    expect(pointsToNextLevel(4)).toBe(1)
    expect(pointsToNextLevel(5)).toBe(15) // 20 - 5
  })

  test('is zero at max level', () => {
    expect(pointsToNextLevel(LEVEL_THRESHOLDS[MAX_LEVEL - 1])).toBe(0)
    expect(pointsToNextLevel(999_999)).toBe(0)
  })
})

describe('levelProgress', () => {
  test('is 0 at the start of a level and approaches 1 near the next', () => {
    expect(levelProgress(5)).toBeCloseTo(0)
    expect(levelProgress(20)).toBeCloseTo(0) // start of level 3
    const nearlyLevel3 = levelProgress(19) // between 5 and 20
    expect(nearlyLevel3).toBeGreaterThan(0.9)
    expect(nearlyLevel3).toBeLessThan(1)
  })

  test('is 1 at max level', () => {
    expect(levelProgress(999_999)).toBe(1)
  })
})

describe('canAccessCourse', () => {
  test('grants access when level meets or exceeds the unlock level', () => {
    expect(canAccessCourse(1, 1)).toBe(true)
    expect(canAccessCourse(5, 3)).toBe(true)
  })

  test('denies access below the unlock level', () => {
    expect(canAccessCourse(1, 3)).toBe(false)
    expect(canAccessCourse(2, 9)).toBe(false)
  })
})
