import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { finalizeCardSetup } from '@/actions/admin/billing'

/**
 * Paystack redirects here after the card-capture charge. We verify + save the
 * card server-side (scoped to the community from ?slug), then bounce back to the
 * Billing tab with a status flag — no client-side finalize effect needed.
 */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const reference = url.searchParams.get('reference') ?? url.searchParams.get('trxref')
  const slug = url.searchParams.get('slug')

  const fallback = new URL('/discover', url.origin)
  if (!slug) return NextResponse.redirect(fallback)

  const community = await prisma.community.findUnique({ where: { slug }, select: { id: true } })
  const billingUrl = new URL(`/${slug}/community`, url.origin)
  billingUrl.searchParams.set('settings', 'billing')

  if (!reference || !community) {
    billingUrl.searchParams.set('billing', 'error')
    return NextResponse.redirect(billingUrl)
  }

  const result = await finalizeCardSetup(reference, community.id)
  billingUrl.searchParams.set('billing', result.success ? 'added' : 'error')
  return NextResponse.redirect(billingUrl)
}
