import { describe, expect, it } from 'vitest'
import { pageItems, parsePageParam } from '@/lib/pagination'

describe('pageItems', () => {
  it('shows a single page for 0 or 1 pages', () => {
    expect(pageItems(1, 0)).toEqual([1])
    expect(pageItems(1, 1)).toEqual([1])
  })

  it('lists every page when there are few', () => {
    expect(pageItems(1, 5)).toEqual([1, 2, 3, 4, 5])
    expect(pageItems(3, 5)).toEqual([1, 2, 3, 4, 5])
  })

  it('collapses the far side with a gap', () => {
    expect(pageItems(1, 14)).toEqual([1, 2, 'gap', 14])
    expect(pageItems(14, 14)).toEqual([1, 'gap', 13, 14])
  })

  it('keeps the current page and its neighbours in the middle', () => {
    expect(pageItems(7, 14)).toEqual([1, 'gap', 6, 7, 8, 'gap', 14])
  })

  it('never hides a single page behind a gap', () => {
    expect(pageItems(4, 14)).toEqual([1, 2, 3, 4, 5, 'gap', 14])
    expect(pageItems(11, 14)).toEqual([1, 'gap', 10, 11, 12, 13, 14])
  })
})

describe('parsePageParam', () => {
  it('accepts positive integers', () => {
    expect(parsePageParam('3')).toBe(3)
    expect(parsePageParam(['2', '9'])).toBe(2)
  })

  it('falls back to 1 for anything else', () => {
    for (const bad of [undefined, '', '0', '-2', '1.5', 'abc']) {
      expect(parsePageParam(bad)).toBe(1)
    }
  })
})
