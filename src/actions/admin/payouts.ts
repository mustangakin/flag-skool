'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireCommunityOwner } from '@/lib/guards'
import { canDisbursePayouts } from '@/lib/community-status'
import { getOwnerBalance } from '@/lib/payouts/balance'
import { PAYOUT_HOLD_DAYS } from '@/lib/payouts/ledger'
import {
  isPaystackConfigured,
  listBanks,
  resolveAccountNumber,
  createTransferRecipient,
} from '@/lib/paystack'

type Result = { success: true } | { success: false; error: string }

const NOT_CONFIGURED = 'Payments are not configured yet. Add your Paystack keys first.'

/** Nigerian banks for the payout connect form. */
export async function listPayoutBanks(): Promise<
  { success: true; banks: { name: string; code: string }[] } | { success: false; error: string }
> {
  const ctx = await requireCommunityOwner()
  if (!ctx.ok) return { success: false, error: ctx.error }
  if (!isPaystackConfigured()) return { success: false, error: NOT_CONFIGURED }
  try {
    const banks = await listBanks()
    return { success: true, banks: banks.map((b) => ({ name: b.name, code: b.code })) }
  } catch {
    return { success: false, error: 'Could not load the bank list. Try again.' }
  }
}

const resolveSchema = z.object({
  accountNumber: z.string().regex(/^\d{10}$/, 'Account number must be 10 digits'),
  bankCode: z.string().min(1, 'Select a bank'),
})

/** Verify a bank account number and return the registered account name. */
export async function resolveBankAccount(
  input: z.infer<typeof resolveSchema>,
): Promise<{ success: true; accountName: string } | { success: false; error: string }> {
  const ctx = await requireCommunityOwner()
  if (!ctx.ok) return { success: false, error: ctx.error }
  if (!isPaystackConfigured()) return { success: false, error: NOT_CONFIGURED }

  const parsed = resolveSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid details.' }

  try {
    const resolved = await resolveAccountNumber(parsed.data.accountNumber, parsed.data.bankCode)
    return { success: true, accountName: resolved.account_name }
  } catch {
    return { success: false, error: 'Could not verify that account. Check the number and bank.' }
  }
}

const connectSchema = z.object({
  businessName: z.string().trim().min(2, 'Enter a business/display name').max(100),
  bankCode: z.string().min(1, 'Select a bank'),
  accountNumber: z.string().regex(/^\d{10}$/, 'Account number must be 10 digits'),
})

/**
 * Connect (or change) the bank the community's earnings are disbursed to.
 * Owner-only: this decides where the money goes. Registers a Paystack transfer
 * recipient (a new one on every change — recipients' bank details are
 * immutable). Blocked while the community is flagged so a scammer under review
 * can't swap in a fresh account.
 */
export async function connectPayoutAccount(
  input: z.infer<typeof connectSchema>,
): Promise<Result> {
  const ctx = await requireCommunityOwner()
  if (!ctx.ok) return { success: false, error: ctx.error }
  if (!isPaystackConfigured()) return { success: false, error: NOT_CONFIGURED }
  const { community } = ctx.value

  if (!canDisbursePayouts(community)) {
    return { success: false, error: 'Payout details are locked while this community is under review.' }
  }

  const parsed = connectSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid details.' }
  const { businessName, bankCode, accountNumber } = parsed.data

  try {
    const resolved = await resolveAccountNumber(accountNumber, bankCode)
    const recipient = await createTransferRecipient({
      name: resolved.account_name,
      account_number: accountNumber,
      bank_code: bankCode,
    })

    await prisma.community.update({
      where: { id: community.id },
      data: {
        payout_recipient_code: recipient.recipient_code,
        payout_bank_code: bankCode,
        payout_account_number: accountNumber,
        payout_account_name: resolved.account_name,
        payout_business_name: businessName,
      },
    })
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Could not connect your bank.' }
  }

  revalidatePath('/[communitySlug]/community', 'page')
  return { success: true }
}

export type OwnerPayoutRow = {
  id: string
  amountKobo: number
  status: string
  createdAt: string
  failureReason: string | null
}

export type PayoutSummary = {
  earnedKobo: number
  onHoldKobo: number
  availableKobo: number
  paidOutKobo: number
  inFlightKobo: number
  platformFeesKobo: number
  payingMembers: number
  holdDays: number
  frozen: boolean
  payouts: OwnerPayoutRow[]
}

/** Earnings + payout history for the Payouts tab. */
export async function getPayoutSummary(): Promise<
  { success: true; value: PayoutSummary } | { success: false; error: string }
> {
  const ctx = await requireCommunityOwner()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { community } = ctx.value

  const [balance, fees, payingMembers, payouts] = await Promise.all([
    getOwnerBalance(community.id),
    prisma.payment.aggregate({
      where: { community_id: community.id, paystack_status: 'success', is_test: false },
      _sum: { platform_fee_kobo: true },
    }),
    prisma.payment.count({
      where: { community_id: community.id, kind: 'membership', paystack_status: 'success', is_test: false },
    }),
    prisma.payout.findMany({
      where: { community_id: community.id },
      orderBy: { created_at: 'desc' },
      take: 10,
      select: { id: true, amount_kobo: true, status: true, created_at: true, failure_reason: true },
    }),
  ])

  return {
    success: true,
    value: {
      ...balance,
      platformFeesKobo: fees._sum.platform_fee_kobo ?? 0,
      payingMembers,
      holdDays: PAYOUT_HOLD_DAYS,
      frozen: !canDisbursePayouts(community),
      payouts: payouts.map((p) => ({
        id: p.id,
        amountKobo: p.amount_kobo,
        status: p.status,
        createdAt: p.created_at.toISOString(),
        failureReason: p.failure_reason,
      })),
    },
  }
}
