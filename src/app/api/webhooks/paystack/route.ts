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

/** Grant access after a successful one-off charge (community membership or course). */
async function handleChargeSuccess(data: Record<string, unknown>): Promise<void> {
  const reference = typeof data.reference === 'string' ? data.reference : null
  const amount = typeof data.amount === 'number' ? data.amount : null
  if (!reference || amount === null) return

  const payment = await prisma.payment.findUnique({ where: { paystack_reference: reference } })
  // No matching payment = a subscription renewal, the card-capture verify charge,
  // or a foreign event. Nothing to grant here; status is handled elsewhere.
  if (!payment) return

  // Guard against partial payments.
  if (amount !== payment.amount_kobo) {
    console.error(`[paystack-webhook] amount mismatch for ${reference}: expected ${payment.amount_kobo}, got ${amount}`)
    return
  }

  const channel = typeof data.channel === 'string' ? data.channel : null
  const paidAt = typeof data.paid_at === 'string' ? new Date(data.paid_at) : new Date()
  const processingFeeKobo = typeof data.fees === 'number' ? data.fees : null

  await grantAccessForPayment(payment, { channel, paidAt, processingFeeKobo })
}

/**
 * Final state of an owner payout (Transfers API). Matched by OUR reference.
 * failed/reversed payouts stop counting against the owner's balance, so the
 * money becomes available to disburse again automatically.
 */
async function handleTransferEvent(
  data: Record<string, unknown>,
  status: 'success' | 'failed' | 'reversed',
): Promise<void> {
  const reference = typeof data.reference === 'string' ? data.reference : null
  if (!reference) return

  const payout = await prisma.payout.findUnique({ where: { reference } })
  if (!payout) return
  // Terminal states are final — ignore out-of-order or replayed events, except
  // a reversal, which can legitimately follow a success.
  if (payout.status === 'failed' || payout.status === 'reversed') return
  if (payout.status === 'success' && status !== 'reversed') return

  const reason =
    status === 'success'
      ? null
      : typeof data.reason === 'string'
        ? data.reason
        : typeof data.gateway_response === 'string'
          ? data.gateway_response
          : `Transfer ${status}`

  await prisma.payout.update({
    where: { id: payout.id },
    data: {
      status,
      completed_at: new Date(),
      failure_reason: reason,
      ...(typeof data.transfer_code === 'string' && { transfer_code: data.transfer_code }),
    },
  })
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
      case 'transfer.success':
        await handleTransferEvent(data, 'success')
        break
      case 'transfer.failed':
        await handleTransferEvent(data, 'failed')
        break
      case 'transfer.reversed':
        await handleTransferEvent(data, 'reversed')
        break
      default:
        break
    }
  } catch (err) {
    // Log but still 200 so Paystack doesn't hammer the retry queue for a
    // transient DB blip; the event can be replayed from the dashboard.
    console.error('[paystack-webhook] handler error:', err instanceof Error ? err.message : err)
  }

  return new Response('OK', { status: 200 })
}
