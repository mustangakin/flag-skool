import { describe, expect, test } from 'vitest'
import {
  DISCOVERY_MIN_DESCRIPTION,
  discoveryChecklist,
  isDiscoveryQualified,
  missingDiscoveryItems,
  type DiscoveryFields,
} from '../discovery-checklist'

const complete: DiscoveryFields = {
  iconPath: 'https://cdn/icon.webp',
  coverImagePath: 'https://cdn/cover.webp',
  description: 'A community for African creators building online businesses.',
  discoveryCategory: 'Education',
  keywords: 'creators, courses',
}

describe('discovery checklist', () => {
  test('a fully filled-in community qualifies', () => {
    expect(isDiscoveryQualified(complete)).toBe(true)
    expect(missingDiscoveryItems(complete)).toEqual([])
    expect(discoveryChecklist(complete).every((c) => c.done)).toBe(true)
  })

  test.each([
    ['iconPath', 'Add a community icon'],
    ['coverImagePath', 'Add a cover image'],
    ['description', 'Write a description'],
    ['discoveryCategory', 'Pick a category'],
    ['keywords', 'Add search keywords'],
  ] as const)('missing %s fails with "%s"', (field, label) => {
    const fields = { ...complete, [field]: null }
    expect(isDiscoveryQualified(fields)).toBe(false)
    expect(missingDiscoveryItems(fields)).toEqual([label])
  })

  test('description must reach the minimum length after trimming', () => {
    const short = '  ' + 'a'.repeat(DISCOVERY_MIN_DESCRIPTION - 1) + '   '
    const exact = '  ' + 'a'.repeat(DISCOVERY_MIN_DESCRIPTION) + '   '
    expect(isDiscoveryQualified({ ...complete, description: short })).toBe(false)
    expect(isDiscoveryQualified({ ...complete, description: exact })).toBe(true)
  })

  test('whitespace-only values do not count', () => {
    expect(isDiscoveryQualified({ ...complete, keywords: '   ' })).toBe(false)
    expect(isDiscoveryQualified({ ...complete, discoveryCategory: ' ' })).toBe(false)
    expect(isDiscoveryQualified({ ...complete, iconPath: '' })).toBe(false)
  })

  test('an empty community lists every requirement', () => {
    const empty: DiscoveryFields = {
      iconPath: null,
      coverImagePath: null,
      description: null,
      discoveryCategory: null,
      keywords: null,
    }
    expect(missingDiscoveryItems(empty)).toHaveLength(5)
  })
})
