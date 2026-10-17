export const dynamic = 'force-dynamic'

import { prisma } from '@/lib/prisma'
import { verifyWebhookSignature } from '@/lib/paystack'
import { grantAccessForPayment } from '@/lib/payments/grant'

/** Extract a Paystack subscription code from the varied event payloads. */
function subscriptionCodeFrom(data: Record<string, unknown>): string | null {
  const direct = data.subscription_code
  if (typeof direct === 'string') return direct
  const sub = data.subscription as Record<string, unknown> | undefined
  if (sub && typeof sub.subscription_code === 'string') return sub.subscription_code
  return null
}

/** The plan code on a charge, when the charge is a subscription invoice. */
function planCodeFrom(data: Record<string, unknown>): string | null {
  const plan = data.plan
  if (typeof plan === 'string' && plan) return plan
  if (plan && typeof plan === 'object') {
    const code = (plan as Record<string, unknown>).plan_code
    if (typeof code === 'string') return code
  }
  return null
}

/**
 * Record a recurring subscription invoice.
 *
 * Renewals arrive as charge.success with a reference we never created, so there
 * is no Payment row to match. Previously these were dropped entirely, leaving
 * the platform with no record of any revenue after the first month.
 */
async function recordSubscriptionCharge(
  data: Record<string, unknown>,
  reference: string,
  amount: number,
): Promise<void> {
  const subscriptionCode = subscriptionCodeFrom(data)
  if (!subscriptionCode) return

  const community = await prisma.community.findFirst({
    where: { subscription_ref: subscriptionCode },
    select: { id: true, owner_id: true },
  })
  if (!community) return

  const channel = typeof data.channel === 'string' ? data.channel : null
  const paidAt = typeof data.paid_at === 'string' ? new Date(data.paid_at) : new Date()

  // Idempotent: the unique reference means a replayed event is a no-op.
  await prisma.payment.upsert({
    where: { paystack_reference: reference },
    create: {
      user_id: community.owner_id,
      community_id: community.id,
      kind: 'subscription',
      amount_kobo: amount,
      currency: 'NGN',
      paystack_reference: reference,
      paystack_status: 'success',
      channel,
      paid_at: paidAt,
    },
    update: { paystack_status: 'success', channel, paid_at: paidAt },
  })
}

/** Grant access after a successful one-off charge (community membership or course). */
async function handleChargeSuccess(data: Record<string, unknown>): Promise<void> {
  const reference = typeof data.reference === 'string' ? data.reference : null
  const amount = typeof data.amount === 'number' ? data.amount : null
  if (!reference || amount === null) return

  const payment = await prisma.payment.findUnique({ where: { paystack_reference: reference } })
  if (!payment) {
    // A subscription renewal we didn't initialize — record the revenue. Anything
    // else (the card-capture verify charge, a foreign event) has nothing to do.
    if (planCodeFrom(data)) await recordSubscriptionCharge(data, reference, amount)
    return
  }

  // Guard against partial payments.
  if (amount !== payment.amount_kobo) {
    console.error(`[paystack-webhook] amount mismatch for ${reference}: expected ${payment.amount_kobo}, got ${amount}`)
    return
  }

  const channel = typeof data.channel === 'string' ? data.channel : null
  const paidAt = typeof data.paid_at === 'string' ? new Date(data.paid_at) : new Date()

  await grantAccessForPayment(payment, { channel, paidAt })
}

/** Move a community's subscription to a new status by its subscription code. */
async function setSubscriptionStatus(data: Record<string, unknown>, status: string): Promise<void> {
  const code = subscriptionCodeFrom(data)
  if (!code) return
  await prisma.community.updateMany({
    where: { subscription_ref: code },
    data: { subscription_status: status },
  })
}

export async function POST(request: Request) {
  const rawBody = await request.text()
  const signature = request.headers.get('x-paystack-signature')

  if (!verifyWebhookSignature(rawBody, signature)) {
    return new Response('Invalid signature', { status: 401 })
  }

  let payload: { event?: string; data?: Record<string, unknown> }
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return new Response('Invalid JSON', { status: 400 })
  }

  const event = payload.event
  const data = payload.data ?? {}

  try {
    switch (event) {
      case 'charge.success':
        await handleChargeSuccess(data)
        break
      case 'subscription.create':
      case 'subscription.enable':
        await setSubscriptionStatus(data, 'active')
        break
      case 'invoice.payment_failed':
        await setSubscriptionStatus(data, 'past_due')
        break
      case 'subscription.disable':
      case 'subscription.not_renew':
        await setSubscriptionStatus(data, 'canceled')
        break
      default:
        break
    }
  } catch (err) {
    // Ask Paystack to retry. This used to return 200 to keep the retry queue
    // quiet, but a transient DB error then silently lost the grant and the buyer
    // depended on their own browser confirming the payment. Every handler here is
    // idempotent (grantAccessForPayment gates on the pending → success
    // transition, the renewal upsert keys on the unique reference), so a retry
    // can only converge on the same state.
    console.error('[paystack-webhook] handler error:', err instanceof Error ? err.message : err)
    return new Response('Handler error', { status: 500 })
  }

  return new Response('OK', { status: 200 })
}
