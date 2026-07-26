export const dynamic = 'force-dynamic'

import { prisma } from '@/lib/prisma'
import { verifyWebhookSignature } from '@/lib/paystack'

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

  await prisma.$transaction(async (tx) => {
    // Optimistic lock: only the first delivery flips pending -> success.
    const updated = await tx.payment.updateMany({
      where: { id: payment.id, paystack_status: { not: 'success' } },
      data: { paystack_status: 'success', amount_kobo: amount, channel, paid_at: paidAt },
    })
    if (updated.count === 0) return

    if (payment.kind === 'membership' && payment.community_id) {
      await tx.membership.upsert({
        where: {
          community_id_user_id: { community_id: payment.community_id, user_id: payment.user_id },
        },
        create: {
          community_id: payment.community_id,
          user_id: payment.user_id,
          payment_id: payment.id,
          status: 'active',
        },
        update: { status: 'active', payment_id: payment.id },
      })
    } else if (payment.course_id) {
      await tx.enrollment.upsert({
        where: { user_id_course_id: { user_id: payment.user_id, course_id: payment.course_id } },
        create: {
          user_id: payment.user_id,
          course_id: payment.course_id,
          payment_id: payment.id,
          status: 'active',
        },
        update: { status: 'active', payment_id: payment.id },
      })
    }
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
