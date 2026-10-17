import 'server-only'

import type { Payment } from '@prisma/client'
import { prisma } from '@/lib/prisma'

/**
 * Idempotently grant access for a successful payment — used by BOTH the Paystack
 * webhook and the redirect callback, so access is granted whichever arrives
 * first (and safely again if both do). Membership unlocks the community; a
 * course payment enrols in that course.
 */
export async function grantAccessForPayment(
  payment: Payment,
  opts?: { channel?: string | null; paidAt?: Date },
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const settled = await tx.payment.updateMany({
      where: { id: payment.id, paystack_status: { not: 'success' } },
      data: {
        paystack_status: 'success',
        channel: opts?.channel ?? payment.channel,
        paid_at: opts?.paidAt ?? payment.paid_at ?? new Date(),
      },
    })

    // Only grant on the pending → success transition.
    //
    // Two reasons this matters. Whichever of the webhook and the confirm action
    // arrives second is a no-op rather than a redundant write. And, more
    // importantly, replaying an old reference can no longer resurrect access
    // that was later cancelled or refunded: a member who left could otherwise
    // call confirmPayment with their original reference and be active again
    // without paying anything.
    if (settled.count === 0) return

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
