import 'server-only'

import { prisma } from '@/lib/prisma'
import { isPaystackConfigured, verifyTransaction } from '@/lib/paystack'
import { grantAccessForPayment } from './grant'

export type ConfirmResult =
  /** Paystack confirmed the charge and access has been granted. */
  | { status: 'granted'; kind: string; communityId: string | null; courseId: string | null }
  /** Nothing is wrong, but the charge isn't confirmed yet — the webhook may still land. */
  | { status: 'pending' }
  /** The charge will never be granted: wrong amount, unknown reference, or Paystack says failed. */
  | { status: 'rejected'; reason: string }

/**
 * Verify a reference with Paystack server-side and grant access if it checks out.
 *
 * Shared by the redirect callback (`/api/payment/callback`) and the InlineJS
 * client flow's `confirmPayment` action, so there is exactly one copy of the
 * amount check. Never called with a client-supplied amount: the only thing the
 * caller controls is the reference, and the amount is compared against the
 * Payment row we created when we initialized the transaction.
 *
 * Safe to call alongside the webhook — `grantAccessForPayment` is idempotent.
 */
export async function confirmPaymentByReference(
  reference: string,
  /**
   * When set, the reference must belong to this user. Passed by the
   * `confirmPayment` action, where the caller supplies the reference; omitted by
   * the Paystack redirect callback, which has no guaranteed session.
   */
  expectedUserId?: string,
): Promise<ConfirmResult> {
  if (!reference || !isPaystackConfigured()) return { status: 'pending' }

  const payment = await prisma.payment.findUnique({ where: { paystack_reference: reference } })
  if (!payment) return { status: 'rejected', reason: 'Unknown payment reference.' }

  // Don't let a caller probe other people's references, or spend our Paystack
  // verify budget on them. Access itself was never at risk — the grant keys off
  // payment.user_id, so confirming someone else's payment only ever helped them.
  if (expectedUserId && payment.user_id !== expectedUserId) {
    return { status: 'rejected', reason: 'Unknown payment reference.' }
  }

  let tx
  try {
    tx = await verifyTransaction(reference)
  } catch {
    // Network blip or Paystack hiccup — the webhook is still the backstop.
    return { status: 'pending' }
  }

  if (tx.status === 'failed' || tx.status === 'reversed') {
    return { status: 'rejected', reason: 'This payment did not go through.' }
  }
  if (tx.status !== 'success') return { status: 'pending' }

  // Guard against a partial payment; Paystack reports the amount actually paid.
  if (tx.amount !== payment.amount_kobo) {
    console.error(
      `[payment-confirm] amount mismatch for ${reference}: expected ${payment.amount_kobo}, got ${tx.amount}`,
    )
    return { status: 'rejected', reason: 'The amount paid did not match the price.' }
  }

  await grantAccessForPayment(payment, {
    channel: tx.channel ?? null,
    paidAt: tx.paid_at ? new Date(tx.paid_at) : undefined,
  })

  return {
    status: 'granted',
    kind: payment.kind,
    communityId: payment.community_id,
    courseId: payment.course_id,
  }
}
