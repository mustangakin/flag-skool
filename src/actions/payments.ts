'use server'

import crypto from 'crypto'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { initializeTransaction } from '@/lib/paystack'
import { transactionFeePct } from '@/lib/plans'
import { platformFeeKobo } from '@/lib/payouts/ledger'
import { canAcceptNewMembers } from '@/lib/community-status'
import { checkEnrollment } from '@/actions/enrollments'
import { getCurrentCommunity, getMembership, isActiveMember } from '@/lib/community'
import { appUrl } from '@/lib/app-url'

type PaymentActionResult = { url: string } | { error: string }

/**
 * Start Paystack checkout to join the community (Skool membership model). The
 * webhook is the source of truth: it creates the Membership only after
 * charge.success. Free communities never reach here (see joinFree).
 *
 * Collect-then-disburse: the full amount lands in the platform's Paystack
 * balance (no split). The owner's share accrues to their payout ledger and is
 * disbursed by staff after the hold window, so a flagged community's money can
 * be frozen. The owner doesn't need a bank connected to start taking payments.
 */
export async function initializeMembershipPayment(): Promise<PaymentActionResult> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return { error: 'You must be signed in to join.' }
    if (!user.email) return { error: 'Your account has no email address.' }

    const community = await getCurrentCommunity()
    if (!community) return { error: 'Community not found.' }
    if (!canAcceptNewMembers(community)) {
      return { error: 'This community is not accepting new members right now.' }
    }
    if (community.price_kobo <= 0) return { error: 'This community is free to join.' }

    const membership = await getMembership(user.id)
    if (isActiveMember(membership)) return { error: 'You are already a member.' }

    // The platform's plan fee, fixed at checkout time (a later plan change
    // doesn't re-price payments already taken).
    const feeKobo = platformFeeKobo(community.price_kobo, transactionFeePct(community.plan))

    const payment = await prisma.payment.create({
      data: {
        user_id: user.id,
        community_id: community.id,
        kind: 'membership',
        amount_kobo: community.price_kobo,
        platform_fee_kobo: feeKobo,
        currency: 'NGN',
        paystack_reference: `fs-mem-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`,
        paystack_status: 'pending',
      },
    })

    const result = await initializeTransaction({
      email: user.email,
      amount: community.price_kobo,
      reference: payment.paystack_reference,
      callback_url: `${appUrl()}/api/payment/callback?slug=${community.slug}`,
      metadata: { kind: 'membership', community_id: community.id, user_id: user.id, payment_id: payment.id },
    })

    return { url: result.authorization_url }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Payment initialization failed.'
    return { error: message }
  }
}

export async function initializePayment(courseId: string): Promise<PaymentActionResult> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'You must be signed in to enroll.' }
    if (!user.email) return { error: 'Your account has no email address. Please update your profile.' }

    const alreadyEnrolled = await checkEnrollment(courseId)
    if (alreadyEnrolled) return { error: 'You are already enrolled in this course.' }

    const course = await prisma.course.findUnique({
      where: { id: courseId, status: 'published' },
      include: { community: { select: { id: true, status: true, plan: true } } },
    })
    if (!course) return { error: 'Course not found.' }
    // A community course pays its owner (minus the plan fee), and can't be
    // bought while the community is under review or removed.
    if (course.community && course.community.status !== 'active') {
      return { error: 'This course is not available for purchase right now.' }
    }

    const payment = await prisma.payment.create({
      data: {
        user_id: user.id,
        course_id: course.id,
        ...(course.community && {
          community_id: course.community.id,
          platform_fee_kobo: platformFeeKobo(course.price_ngn, transactionFeePct(course.community.plan)),
        }),
        amount_kobo: course.price_ngn,
        currency: 'NGN',
        paystack_reference: `fs-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`,
        paystack_status: 'pending',
      },
    })

    const result = await initializeTransaction({
      email: user.email,
      amount: course.price_ngn,
      reference: payment.paystack_reference,
      callback_url: `${appUrl()}/courses/${course.slug}?payment=success`,
      metadata: { course_id: course.id, user_id: user.id, payment_id: payment.id },
    })

    return { url: result.authorization_url }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Payment initialization failed.'
    return { error: message }
  }
}
