import { NextResponse } from 'next/server'
import { confirmPaymentByReference } from '@/lib/payments/confirm'

/**
 * Fallback path for a membership payment that still came back by redirect.
 *
 * The primary flow is now InlineJS (`resumeTransaction`), which keeps the member
 * on the page and confirms through the `confirmPayment` server action — so this
 * route only runs for channels that redirect anyway, or if the modal is blocked.
 * The webhook remains the production source of truth; all three paths funnel
 * into the same idempotent grant.
 */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const slug = url.searchParams.get('slug')
  const reference = url.searchParams.get('reference') ?? url.searchParams.get('trxref')

  if (!slug) return NextResponse.redirect(new URL('/discover', url.origin))
  if (!reference) return NextResponse.redirect(new URL(`/${slug}`, url.origin))

  const result = await confirmPaymentByReference(reference)
  if (result.status === 'granted') {
    return NextResponse.redirect(new URL(`/${slug}/community`, url.origin))
  }

  // Not confirmed yet — send them to the about page, which polls for membership.
  const pending = new URL(`/${slug}`, url.origin)
  pending.searchParams.set('payment', result.status === 'rejected' ? 'failed' : 'success')
  return NextResponse.redirect(pending)
}
