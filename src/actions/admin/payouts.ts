'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireCommunityOwner } from '@/lib/guards'
import { transactionFeePct } from '@/lib/plans'
import {
  isPaystackConfigured,
  listBanks,
  resolveAccountNumber,
  createSubaccount,
  updateSubaccount,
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
 * Connect (or update) the community's payout bank. Creates a Paystack subaccount
 * whose `percentage_charge` is the platform fee for the community's plan — so on
 * a split, the platform keeps that %, the owner's subaccount receives the rest
 * and Paystack settles it to their bank.
 */
export async function connectPayoutAccount(
  input: z.infer<typeof connectSchema>,
): Promise<Result> {
  const ctx = await requireCommunityOwner()
  if (!ctx.ok) return { success: false, error: ctx.error }
  if (!isPaystackConfigured()) return { success: false, error: NOT_CONFIGURED }
  const { community } = ctx.value

  const parsed = connectSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid details.' }
  const { businessName, bankCode, accountNumber } = parsed.data

  const feePct = transactionFeePct(community.plan)

  try {
    const resolved = await resolveAccountNumber(accountNumber, bankCode)

    let subaccountCode = community.paystack_subaccount_code
    if (subaccountCode) {
      await updateSubaccount(subaccountCode, {
        business_name: businessName,
        settlement_bank: bankCode,
        account_number: accountNumber,
        percentage_charge: feePct,
      })
    } else {
      const sub = await createSubaccount({
        business_name: businessName,
        settlement_bank: bankCode,
        account_number: accountNumber,
        percentage_charge: feePct,
      })
      subaccountCode = sub.subaccount_code
    }

    await prisma.community.update({
      where: { id: community.id },
      data: {
        paystack_subaccount_code: subaccountCode,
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

/** Earnings summary for the Payouts tab: owner's net take, platform fees, paying members. */
export async function getPayoutSummary(): Promise<
  | { success: true; netEarnedKobo: number; platformFeesKobo: number; payingMembers: number }
  | { success: false; error: string }
> {
  const ctx = await requireCommunityOwner()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { community } = ctx.value

  const agg = await prisma.payment.aggregate({
    where: { community_id: community.id, kind: 'membership', paystack_status: 'success' },
    _sum: { amount_kobo: true, platform_fee_kobo: true },
    _count: { _all: true },
  })
  const gross = agg._sum.amount_kobo ?? 0
  const fees = agg._sum.platform_fee_kobo ?? 0
  return {
    success: true,
    netEarnedKobo: gross - fees,
    platformFeesKobo: fees,
    payingMembers: agg._count._all,
  }
}
