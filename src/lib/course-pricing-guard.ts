/**
 * Course prices are money, so only the community owner may set them. Pure so
 * the course actions and the course form share one rule.
 */

export type CoursePricing = { accessType: string; priceKobo: number }

export const COURSE_PRICE_OWNER_ONLY = 'Only the community owner can set course prices.'

/**
 * True when saving `after` over `before` (null = new course) would make a
 * course paid, change its price, or make a paid course non-paid.
 */
export function changesCoursePricing(before: CoursePricing | null, after: CoursePricing): boolean {
  const wasPaid = before?.accessType === 'buy'
  const isPaid = after.accessType === 'buy'
  if (!wasPaid && !isPaid) return false
  if (wasPaid !== isPaid) return true
  return before?.priceKobo !== after.priceKobo
}
