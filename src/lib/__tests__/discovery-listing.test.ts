import { describe, expect, test } from 'vitest'
import { getListingChecklist, isListingQualified, missingListingItems, type ListingFields } from '../discovery-listing'

const complete: ListingFields = {
  iconPath: 'https://cdn/icon.webp',
  coverImagePath: 'https://cdn/cover.webp',
  description: 'A community for African creators building online businesses.',
  discoveryCategory: 'Business',
  keywords: 'creators, business',
}

describe('discovery listing checklist', () => {
  test('a fully set-up community qualifies', () => {
    expect(isListingQualified(complete)).toBe(true)
    expect(missingListingItems(complete)).toEqual([])
  })

  test('each missing field blocks listing', () => {
    for (const key of Object.keys(complete) as (keyof ListingFields)[]) {
      const fields = { ...complete, [key]: null }
      expect(isListingQualified(fields)).toBe(false)
      expect(getListingChecklist(fields).find((i) => i.key === key)?.done).toBe(false)
    }
  })

  test('a short or whitespace-only description does not count', () => {
    expect(isListingQualified({ ...complete, description: 'Too short' })).toBe(false)
    expect(isListingQualified({ ...complete, description: ' '.repeat(40) })).toBe(false)
  })

  test('blank keywords and category do not count', () => {
    expect(isListingQualified({ ...complete, keywords: '   ' })).toBe(false)
    expect(isListingQualified({ ...complete, discoveryCategory: '' })).toBe(false)
  })

  test('lists what is missing by label', () => {
    expect(missingListingItems({ ...complete, iconPath: null, keywords: '' })).toEqual([
      'Add a community icon',
      'Add search keywords',
    ])
  })
})
