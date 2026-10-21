'use server'

import crypto from 'crypto'
import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requirePlatformAdmin } from '@/lib/guards'
import { canDisbursePayouts } from '@/lib/community-status'
import { getOwnerBalance } from '@/lib/payouts/balance'
import { MIN_PAYOUT_KOBO } from '@/lib/payouts/ledger'
import { initiateTransfer, isPaystackConfigured } from '@/lib/paystack'
import { formatNaira } from '@/lib/utils'
import { disburseSchema } from '@/lib/validations/platform'

type Result = { success: true; amountKobo: number } | { success: false; error: string }

/**
 * Send a community owner their whole available balance from the platform's
 * Paystack balance (collect-then-disburse). Staff-initiated on purpose: a human
 * looks at the community before money leaves.
 *
 * Double-pay safety: the balance is read and the Payout row reserved inside one
 * transaction holding a row lock on the community, so two concurrent clicks
 * serialize — the second sees the first's reservation and finds nothing left.
 * The Payout's reference is also Paystack's idempotency key.
 */
export async function disburseCommunityPayout(input: { communityId: string }): Promise<Result> {
  const ctx = await requirePlatformAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }
  if (!isPaystackConfigured()) return { success: false, error: 'Paystack is not configured.' }

  const parsed = disburseSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' }
  const { communityId } = parsed.data

  let reserved: { id: string; reference: string; amountKobo: number; recipient: string; name: string }
  try {
    reserved = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM communities WHERE id = ${communityId}::uuid FOR UPDATE`

      const community = await tx.community.findUnique({
        where: { id: communityId },
        select: { id: true, name: true, status: true, payout_recipient_code: true },
      })
      if (!community) throw new Error('Community not found.')
      if (!canDisbursePayouts(community)) throw new Error(`Payouts are frozen: community is ${community.status}.`)
      if (!community.payout_recipient_code) throw new Error('The owner has not connected a payout bank.')

      const balance = await getOwnerBalance(communityId, tx)
      if (balance.availableKobo < MIN_PAYOUT_KOBO) {
        throw new Error(`Available balance ${formatNaira(balance.availableKobo)} is below the ${formatNaira(MIN_PAYOUT_KOBO)} minimum.`)
      }

      const reference = `fs-po-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
      const payout = await tx.payout.create({
        data: {
          community_id: communityId,
          amount_kobo: balance.availableKobo,
          status: 'pending',
          reference,
          recipient_code: community.payout_recipient_code,
          initiated_by: ctx.value.userId,
        },
        select: { id: true },
      })
      await tx.platformAuditLog.create({
        data: {
          actor_id: ctx.value.userId,
          community_id: communityId,
          action: 'payout_initiated',
          metadata: { payoutId: payout.id, amountKobo: balance.availableKobo, reference },
        },
      })
      return {
        id: payout.id,
        reference,
        amountKobo: balance.availableKobo,
        recipient: community.payout_recipient_code,
        name: community.name,
      }
    })
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Could not start the payout.' }
  }

  // Outside the transaction: never hold a DB lock across a network call.
  try {
    const transfer = await initiateTransfer({
      amount: reserved.amountKobo,
      recipient: reserved.recipient,
      reference: reserved.reference,
      reason: `Flag Skool payout: ${reserved.name}`.slice(0, 100),
    })
    // 'success' may arrive synchronously; otherwise the webhook finalizes it.
    // 'otp' means transfer OTP is still enabled on the Paystack account — the
    // payout stays reserved (processing) until someone finalizes it there.
    await prisma.payout.update({
      where: { id: reserved.id },
      data: {
        transfer_code: transfer.transfer_code,
        status: transfer.status === 'success' ? 'success' : transfer.status === 'failed' ? 'failed' : 'processing',
        ...(transfer.status === 'success' && { completed_at: new Date() }),
        ...(transfer.status === 'otp' && { failure_reason: 'Awaiting OTP in the Paystack dashboard (disable transfer OTP).' }),
        ...(transfer.status === 'failed' && { failure_reason: 'Paystack rejected the transfer.', completed_at: new Date() }),
      },
    })
  } catch (err) {
    // A network error (fetch TypeError) means we don't know whether Paystack
    // accepted the transfer — keep the money reserved and let the webhook (or a
    // human checking the dashboard) settle it, rather than risk paying twice.
    if (err instanceof TypeError) {
      await prisma.payout.update({
        where: { id: reserved.id },
        data: { status: 'processing', failure_reason: 'No response from Paystack — verify this transfer in the dashboard.' },
      })
      return { success: false, error: 'No response from Paystack. The payout is reserved; check the Paystack dashboard.' }
    }

    // Paystack refused the request outright: release the reservation.
    const message = err instanceof Error ? err.message : 'Transfer request failed.'
    await prisma.$transaction([
      prisma.payout.update({
        where: { id: reserved.id },
        data: { status: 'failed', failure_reason: message, completed_at: new Date() },
      }),
      prisma.platformAuditLog.create({
        data: {
          actor_id: ctx.value.userId,
          community_id: communityId,
          action: 'payout_failed',
          reason: message,
          metadata: { payoutId: reserved.id },
        },
      }),
    ])
    return { success: false, error: `Paystack: ${message}` }
  }

  revalidatePath('/platform', 'layout')
  return { success: true, amountKobo: reserved.amountKobo }
}

const resolveSchema = z.object({
  payoutId: z.string().uuid('Invalid payout.'),
  outcome: z.enum(['success', 'failed']),
  reason: z.string().trim().min(5, 'Give a reason (at least 5 characters).').max(500),
})

/**
 * Manually settle a payout stuck in pending/processing (OTP not finalized, or no
 * response from Paystack) after checking the Paystack dashboard. 'failed'
 * returns the amount to the owner's available balance.
 */
export async function resolvePayout(
  input: z.infer<typeof resolveSchema>,
): Promise<{ success: true } | { success: false; error: string }> {
  const ctx = await requirePlatformAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }

  const parsed = resolveSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' }
  const { payoutId, outcome, reason } = parsed.data

  const payout = await prisma.payout.findUnique({ where: { id: payoutId } })
  if (!payout) return { success: false, error: 'Payout not found.' }
  if (payout.status !== 'pending' && payout.status !== 'processing') {
    return { success: false, error: `This payout is already ${payout.status}.` }
  }

  await prisma.$transaction([
    prisma.payout.update({
      where: { id: payoutId },
      data: { status: outcome, completed_at: new Date(), failure_reason: outcome === 'failed' ? reason : null },
    }),
    prisma.platformAuditLog.create({
      data: {
        actor_id: ctx.value.userId,
        community_id: payout.community_id,
        action: outcome === 'success' ? 'payout_marked_success' : 'payout_failed',
        reason,
        metadata: { payoutId },
      },
    }),
  ])

  revalidatePath('/platform', 'layout')
  return { success: true }
}
