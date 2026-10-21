/**
 * Owner earnings ledger for the collect-then-disburse model. Pure module (no DB)
 * so the money math is unit-tested in isolation.
 *
 * Every paid join / community-course purchase lands in the platform's Paystack
 * balance. The owner's share of a payment is
 *   amount − platform plan fee − Paystack processing fee.
 * A share becomes withdrawable once it has aged past the hold window (refund /
 * chargeback / scam buffer). Payouts that failed or were reversed don't count,
 * so their amount returns to the available balance automatically.
 */

/** Days a payment is held before the owner's share can be disbursed. */
export const PAYOUT_HOLD_DAYS = 7

/** Smallest disbursement (₦1,000) — keeps Paystack transfer fees proportionate. */
export const MIN_PAYOUT_KOBO = 100_000

/** Payout statuses that consume balance (money sent or on its way). */
export const BALANCE_CONSUMING_PAYOUT_STATUSES = ['pending', 'processing', 'success'] as const

export type PaymentSums = {
  amountKobo: number
  platformFeeKobo: number
  processingFeeKobo: number
}

export type PayoutSums = {
  /** Paystack confirmed the transfer. */
  successKobo: number
  /** Created or in flight (pending/processing) — reserved, not yet confirmed. */
  inFlightKobo: number
}

export type OwnerBalance = {
  /** Owner share of every successful payment, matured or not. */
  earnedKobo: number
  /** Owner share still inside the hold window. */
  onHoldKobo: number
  /** Matured share minus everything paid out or in flight. Never negative. */
  availableKobo: number
  paidOutKobo: number
  inFlightKobo: number
}

/** Owner's share of a set of payments. Clamped at zero. */
export function ownerShareKobo(sums: PaymentSums): number {
  return Math.max(0, sums.amountKobo - sums.platformFeeKobo - sums.processingFeeKobo)
}

/**
 * Balance from aggregate sums: `matured` = payments paid before the hold cutoff,
 * `all` = every successful payment.
 */
export function computeOwnerBalance(input: {
  matured: PaymentSums
  all: PaymentSums
  payouts: PayoutSums
}): OwnerBalance {
  const earned = ownerShareKobo(input.all)
  const matured = ownerShareKobo(input.matured)
  const consumed = input.payouts.successKobo + input.payouts.inFlightKobo
  return {
    earnedKobo: earned,
    onHoldKobo: Math.max(0, earned - matured),
    availableKobo: Math.max(0, matured - consumed),
    paidOutKobo: input.payouts.successKobo,
    inFlightKobo: input.payouts.inFlightKobo,
  }
}

/** The cutoff before which a payment counts as matured. */
export function holdCutoff(now: Date, holdDays: number = PAYOUT_HOLD_DAYS): Date {
  return new Date(now.getTime() - holdDays * 24 * 60 * 60 * 1000)
}

/** Platform plan fee for a payment, rounded to whole kobo. */
export function platformFeeKobo(amountKobo: number, feePct: number): number {
  return Math.round((amountKobo * feePct) / 100)
}
