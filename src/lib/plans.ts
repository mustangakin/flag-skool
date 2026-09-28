/**
 * Platform plans (Skool-style). Plain module — safe to import from both client
 * and server. The plan a community is on gates two already-built features
 * (custom URL + affiliates) and sets the transaction-fee % used by split
 * payments (Phase C). Prices are in kobo; yearly = 10× monthly (2 months free).
 */

export type PlanId = 'basic' | 'pro'
export type PlanInterval = 'monthly' | 'yearly'

export const PLAN_IDS = ['basic', 'pro'] as const
export const PLAN_INTERVALS = ['monthly', 'yearly'] as const

/** Free-trial length for a new community, in days. */
export const TRIAL_DAYS = 14

/** Yearly = this many months charged (12 − 2 free). */
const YEARLY_MONTHS = 10

export type PlanFeature = { label: string; included: boolean }

export type PlatformPlan = {
  id: PlanId
  name: string
  /** Monthly price in kobo. */
  monthlyKobo: number
  /** Transaction fee taken on member payments, as a percentage. */
  transactionFeePct: number
  tagline: string
  /** Whether this plan unlocks a custom community URL. */
  customUrl: boolean
  /** Whether this plan unlocks the affiliate program. */
  affiliates: boolean
  features: PlanFeature[]
}

export const PLATFORM_PLANS: Record<PlanId, PlatformPlan> = {
  basic: {
    id: 'basic',
    name: 'Basic',
    monthlyKobo: 990_000, // ₦9,900
    transactionFeePct: 10,
    tagline: 'Everything you need to launch a community.',
    customUrl: false,
    affiliates: false,
    features: [
      { label: 'Unlimited courses', included: true },
      { label: 'Unlimited members', included: true },
      { label: 'Unlimited admins & moderators', included: true },
      { label: 'Community, classroom & calendar', included: true },
      { label: '10% transaction fee', included: true },
      { label: 'Custom URL', included: false },
      { label: 'Affiliate program', included: false },
    ],
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    monthlyKobo: 9_900_000, // ₦99,000
    transactionFeePct: 2.9,
    tagline: 'For creators scaling a paid community.',
    customUrl: true,
    affiliates: true,
    features: [
      { label: 'Everything in Basic', included: true },
      { label: 'Lowest 2.9% transaction fee', included: true },
      { label: 'Custom URL', included: true },
      { label: 'Affiliate program', included: true },
      { label: 'Priority support', included: true },
    ],
  },
}

/** Ordered list for rendering the plan grid. */
export const PLAN_LIST: PlatformPlan[] = [PLATFORM_PLANS.basic, PLATFORM_PLANS.pro]

/** Narrow an arbitrary string to a known plan id, defaulting to 'basic'. */
export function toPlanId(value: string | null | undefined): PlanId {
  return value === 'pro' ? 'pro' : 'basic'
}

/** Price in kobo for a plan on a given billing interval. */
export function planPriceKobo(planId: PlanId, interval: PlanInterval): number {
  const monthly = PLATFORM_PLANS[planId].monthlyKobo
  return interval === 'yearly' ? monthly * YEARLY_MONTHS : monthly
}

/** Whether the plan is Pro (unlocks custom URL + affiliates). */
export function isProPlan(planId: string | null | undefined): boolean {
  return toPlanId(planId) === 'pro'
}

/** Transaction-fee percentage for a plan, consumed by Phase C split payments. */
export function transactionFeePct(planId: string | null | undefined): number {
  return PLATFORM_PLANS[toPlanId(planId)].transactionFeePct
}

export type PayoutEstimate = {
  grossKobo: number
  /** Flag Skool's transaction fee at the plan's rate. */
  feeKobo: number
  /** The plan's own monthly price. */
  planKobo: number
  /** What the creator keeps, before Paystack's processing fees. */
  keepKobo: number
}

/**
 * Illustrative monthly payout for a paid community: members × price, minus the
 * plan's transaction fee and the plan's monthly price. Excludes Paystack's own
 * processing fees, which depend on the payment channel.
 */
export function estimateMonthlyPayout({
  members,
  priceKobo,
  planId,
}: {
  members: number
  priceKobo: number
  planId: PlanId
}): PayoutEstimate {
  const plan = PLATFORM_PLANS[planId]
  const grossKobo = Math.max(0, Math.floor(members)) * Math.max(0, Math.round(priceKobo))
  const feeKobo = Math.round((grossKobo * plan.transactionFeePct) / 100)
  const planKobo = plan.monthlyKobo
  return { grossKobo, feeKobo, planKobo, keepKobo: grossKobo - feeKobo - planKobo }
}
