'use server'

import crypto from 'crypto'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { initializeTransaction } from '@/lib/paystack'
import { checkEnrollment } from '@/actions/enrollments'

type PaymentActionResult = { url: string } | { error: string }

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

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3001'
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
