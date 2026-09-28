import { describe, expect, test } from 'vitest'
import { getVisibleTabs } from '@/components/community/community-tabs'
import { isImmersiveRoute, splitMobileTabs } from '../mobile-tab-bar'

describe('splitMobileTabs', () => {
  test('six sections: four by mobile priority, the rest behind More', () => {
    const { primary, overflow } = splitMobileTabs(getVisibleTabs())
    expect(primary.map((t) => t.key)).toEqual(['community', 'classroom', 'calendar', 'leaderboards'])
    expect(overflow.map((t) => t.key)).toEqual(['members', 'about'])
  })

  test('five or fewer sections all fit, with no More slot', () => {
    const { primary, overflow } = splitMobileTabs(getVisibleTabs(['members', 'calendar']))
    expect(primary.map((t) => t.key)).toEqual(['community', 'classroom', 'leaderboards', 'about'])
    expect(overflow).toEqual([])
  })
})

describe('isImmersiveRoute', () => {
  test('course and lesson pages hide the bar', () => {
    expect(isImmersiveRoute('/flag-skool/classroom/intro', 'flag-skool')).toBe(true)
    expect(isImmersiveRoute('/flag-skool/classroom/intro/edit', 'flag-skool')).toBe(true)
  })

  test('the classroom list and other sections keep it', () => {
    expect(isImmersiveRoute('/flag-skool/classroom', 'flag-skool')).toBe(false)
    expect(isImmersiveRoute('/flag-skool/classroom/', 'flag-skool')).toBe(false)
    expect(isImmersiveRoute('/flag-skool/community', 'flag-skool')).toBe(false)
  })
})
