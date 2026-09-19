import { describe, expect, test } from 'vitest'
import { isTabActive } from '../community-tabs'

describe('isTabActive', () => {
  test('About (community root) is active only on the root itself', () => {
    expect(isTabActive('/flag-skool', '/flag-skool', true)).toBe(true)
    expect(isTabActive('/flag-skool/', '/flag-skool', true)).toBe(true)
    expect(isTabActive('/flag-skool/community', '/flag-skool', true)).toBe(false)
    expect(isTabActive('/flag-skool/members', '/flag-skool', true)).toBe(false)
    expect(isTabActive('/flag-skool/map', '/flag-skool', true)).toBe(false)
  })

  test('section tabs are active on their path and sub-paths', () => {
    expect(isTabActive('/flag-skool/community', '/flag-skool/community', false)).toBe(true)
    expect(isTabActive('/flag-skool/community/post/abc', '/flag-skool/community', false)).toBe(true)
    expect(isTabActive('/flag-skool/classroom/course-1/lesson-2', '/flag-skool/classroom', false)).toBe(true)
  })

  test('section tabs do not match a sibling that shares a prefix', () => {
    expect(isTabActive('/flag-skool/communityx', '/flag-skool/community', false)).toBe(false)
    expect(isTabActive('/flag-skool/members', '/flag-skool/community', false)).toBe(false)
  })
})
