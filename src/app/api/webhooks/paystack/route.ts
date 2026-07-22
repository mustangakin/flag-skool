export const dynamic = 'force-dynamic'

import { prisma } from '@/lib/prisma'
import { verifyWebhookSignature } from '@/lib/paystack'
import { paystackWebhookSchema } from '@/lib/validations/payment'

export async function POST(request: Request) {
  const rawBody = await request.text()
  const signature = request.headers.get('x-paystack-signature')

  if (!verifyWebhookSignature(rawBody, signature)) {
    return new Response('Invalid signature', { status: 401 })
  }

  let parsed: ReturnType<typeof paystackWebhookSchema.safeParse>
  try {
    parsed = paystackWebhookSchema.safeParse(JSON.parse(rawBody))
  } catch {
    return new Response('Invalid JSON', { status: 400 })
  }

  if (!parsed.success) {
    return new Response('Invalid payload', { status: 400 })
  }

  const payload = parsed.data

  if (payload.event !== 'charge.success') {
    return new Response('OK', { status: 200 })
  }

  const { reference, amount, channel, paid_at, customer } = payload.data

  const payment = await prisma.payment.findUnique({
    where: { paystack_reference: reference },
  })

  if (!payment) {
    // Unknown reference (test event, different environment, etc.) — return 200 so
    // Paystack stops retrying instead of generating noise in the retry queue.
    return new Response('OK', { status: 200 })
  }

  // Guard against partial payments: the amount Paystack reports must match what
  // we recorded when the transaction was initialized.
  if (amount !== payment.amount_kobo) {
    console.error(
      `[paystack-webhook] Amount mismatch for ref ${reference}: expected ${payment.amount_kobo}, got ${amount}`,
    )
    return new Response('OK', { status: 200 })
  }

  // Use an interactive transaction with an optimistic-lock update so that two
  // concurrent webhook deliveries cannot both grant access twice.
  await prisma.$transaction(async (tx) => {
    const updated = await tx.payment.updateMany({
      where: { id: payment.id, paystack_status: { not: 'success' } },
      data: {
        paystack_status: 'success',
        amount_kobo: amount,
        channel: channel ?? null,
        paid_at: paid_at ? new Date(paid_at) : new Date(),
      },
    })

    // count === 0 means a concurrent delivery already committed — skip granting access.
    if (updated.count === 0) return

    // Branch on what was purchased. Membership (Skool model) unlocks the whole
    // community; a course payment enrolls in that one course (legacy path).
    if (payment.kind === 'membership' && payment.community_id) {
      await tx.membership.upsert({
        where: {
          community_id_user_id: {
            community_id: payment.community_id,
            user_id: payment.user_id,
          },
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

  void customer

  return new Response('OK', { status: 200 })
}
