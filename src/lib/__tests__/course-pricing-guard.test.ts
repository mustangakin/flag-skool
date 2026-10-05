import { describe, expect, test } from 'vitest'
import { changesCoursePricing } from '../course-pricing-guard'

describe('changesCoursePricing', () => {
  test('creating a free course is not a pricing change', () => {
    expect(changesCoursePricing(null, { accessType: 'open', priceKobo: 0 })).toBe(false)
    expect(changesCoursePricing(null, { accessType: 'level', priceKobo: 0 })).toBe(false)
  })

  test('creating a paid course is a pricing change', () => {
    expect(changesCoursePricing(null, { accessType: 'buy', priceKobo: 500_000 })).toBe(true)
  })

  test('switching between non-paid access types is allowed', () => {
    expect(changesCoursePricing({ accessType: 'open', priceKobo: 0 }, { accessType: 'time', priceKobo: 0 })).toBe(false)
  })

  test('making a course paid or free is a pricing change', () => {
    expect(changesCoursePricing({ accessType: 'open', priceKobo: 0 }, { accessType: 'buy', priceKobo: 100 })).toBe(true)
    expect(changesCoursePricing({ accessType: 'buy', priceKobo: 100 }, { accessType: 'open', priceKobo: 0 })).toBe(true)
  })

  test('editing a paid course without touching its price is allowed', () => {
    expect(changesCoursePricing({ accessType: 'buy', priceKobo: 100 }, { accessType: 'buy', priceKobo: 100 })).toBe(false)
  })

  test('repricing a paid course is a pricing change', () => {
    expect(changesCoursePricing({ accessType: 'buy', priceKobo: 100 }, { accessType: 'buy', priceKobo: 200 })).toBe(true)
  })
})
