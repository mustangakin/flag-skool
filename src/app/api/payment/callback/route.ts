import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { isPaystackConfigured, verifyTransaction } from '@/lib/paystack'
import { grantAccessForPayment } from '@/lib/payments/grant'

/**
 * Paystack redirects the buyer here after a membership payment. We verify the
 * transaction with Paystack server-side and grant access immediately — so joins
 * work locally without an inbound webhook. The webhook remains the production
 * source of truth (both use the same idempotent grant).
 */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const slug = url.searchParams.get('slug')
  const reference = url.searchParams.get('reference') ?? url.searchParams.get('trxref')

  const community = slug
    ? new URL(`/${slug}`, url.origin)
    : new URL('/discover', url.origin)

  if (!slug || !reference || !isPaystackConfigured()) {
    return NextResponse.redirect(community)
  }

  try {
    const tx = await verifyTransaction(reference)
    const payment = await prisma.payment.findUnique({ where: { paystack_reference: reference } })
    if (tx.status === 'success' && payment && tx.amount === payment.amount_kobo) {
      await grantAccessForPayment(payment, { channel: tx.channel ?? null, processingFeeKobo: tx.fees ?? null })
      return NextResponse.redirect(new URL(`/${slug}/community`, url.origin))
    }
  } catch {
    /* fall through to the about page */
  }

  // Not confirmed yet — send them to the about page, which polls for membership.
  const pending = new URL(`/${slug}`, url.origin)
  pending.searchParams.set('payment', 'success')
  return NextResponse.redirect(pending)
}
