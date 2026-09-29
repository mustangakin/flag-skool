import { describe, expect, test } from 'vitest'
import { getVisibleTabs, isTabActive } from '../community-tabs'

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

describe('getVisibleTabs', () => {
  test('drops beta-hidden Map and keeps Skool order', () => {
    expect(getVisibleTabs().map((t) => t.key)).toEqual([
      'community',
      'classroom',
      'calendar',
      'members',
      'leaderboards',
      'about',
    ])
  })

  test('drops tabs an admin has hidden', () => {
    const keys = getVisibleTabs(['calendar', 'members']).map((t) => t.key)
    expect(keys).not.toContain('calendar')
    expect(keys).not.toContain('members')
    expect(keys[0]).toBe('community')
  })
})
