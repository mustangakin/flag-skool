import { describe, expect, test } from 'vitest'
import { isTabActive } from '../community-tabs'

describe('isTabActive', () => {
  test('About is its own page, not the community root', () => {
    expect(isTabActive('/flag-skool/about', '/flag-skool/about')).toBe(true)
    expect(isTabActive('/flag-skool/about/', '/flag-skool/about')).toBe(true)
    expect(isTabActive('/flag-skool/community', '/flag-skool/about')).toBe(false)
    expect(isTabActive('/flag-skool', '/flag-skool/about')).toBe(false)
  })

  test('section tabs are active on their path and sub-paths', () => {
    expect(isTabActive('/flag-skool/community', '/flag-skool/community')).toBe(true)
    expect(isTabActive('/flag-skool/community/post/abc', '/flag-skool/community')).toBe(true)
    expect(isTabActive('/flag-skool/classroom/course-1/lesson-2', '/flag-skool/classroom')).toBe(true)
  })

  test('section tabs do not match a sibling that shares a prefix', () => {
    expect(isTabActive('/flag-skool/communityx', '/flag-skool/community')).toBe(false)
    expect(isTabActive('/flag-skool/members', '/flag-skool/community')).toBe(false)
  })
})
