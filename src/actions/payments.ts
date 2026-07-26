'use server'

import crypto from 'crypto'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { initializeTransaction } from '@/lib/paystack'
import { transactionFeePct } from '@/lib/plans'
import { checkEnrollment } from '@/actions/enrollments'
import { getCurrentCommunity, getMembership, isActiveMember } from '@/lib/community'

type PaymentActionResult = { url: string } | { error: string }

function appUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
}

/**
 * Start Paystack checkout to join the community (Skool membership model). The
 * webhook is the source of truth: it creates the Membership only after
 * charge.success. Free communities never reach here (see joinFree).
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
    if (!community.doors_open) return { error: 'This community is not accepting new members right now.' }
    if (community.price_kobo <= 0) return { error: 'This community is free to join.' }
    // The owner must have connected a payout bank (subaccount) so their share
    // can be split out; otherwise there's nowhere to settle their money.
    if (!community.paystack_subaccount_code) {
      return { error: "This community isn't accepting payments yet. Please check back soon." }
    }

    const membership = await getMembership(user.id)
    if (isActiveMember(membership)) return { error: 'You are already a member.' }

    // Record the platform's cut for reporting; Paystack enforces the actual
    // split via the subaccount's percentage_charge.
    const platformFeeKobo = Math.round((community.price_kobo * transactionFeePct(community.plan)) / 100)

    const payment = await prisma.payment.create({
      data: {
        user_id: user.id,
        community_id: community.id,
        kind: 'membership',
        amount_kobo: community.price_kobo,
        platform_fee_kobo: platformFeeKobo,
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
      subaccount: community.paystack_subaccount_code,
      bearer: 'subaccount', // owner bears Paystack processing; platform's fee stays clean margin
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
    })
    if (!course) return { error: 'Course not found.' }

    const payment = await prisma.payment.create({
      data: {
        user_id: user.id,
        course_id: course.id,
        amount_kobo: course.price_ngn,
        currency: 'NGN',
        paystack_reference: `fs-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`,
        paystack_status: 'pending',
      },
    })

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
    const result = await initializeTransaction({
      email: user.email,
      amount: course.price_ngn,
      reference: payment.paystack_reference,
      callback_url: `${appUrl}/courses/${course.slug}?payment=success`,
      metadata: { course_id: course.id, user_id: user.id, payment_id: payment.id },
    })

    return { url: result.authorization_url }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Payment initialization failed.'
    return { error: message }
  }
}
