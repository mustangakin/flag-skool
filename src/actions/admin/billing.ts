'use server'

import crypto from 'crypto'
import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import type { Community } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { createClient } from '@/lib/supabase/server'
import { requireCommunityAdmin } from '@/lib/guards'
import { PLAN_IDS, PLAN_INTERVALS, toPlanId, transactionFeePct } from '@/lib/plans'
import {
  isPaystackConfigured,
  initializeTransaction,
  verifyTransaction,
  refundTransaction,
  createSubscription,
  disableSubscription,
  updateSubaccount,
  subscriptionPlanCode,
} from '@/lib/paystack'

type Result = { success: true } | { success: false; error: string }

/** Small refundable charge used only to capture a reusable card authorization. */
const CARD_CAPTURE_KOBO = 5000 // ₦50
const NOT_CONFIGURED = 'Payments are not configured yet. Add your Paystack keys first.'

function appUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
}

/** Begin card capture: a small charge (refunded) that yields a reusable authorization. */
export async function startCardSetup(): Promise<{ success: true; url: string } | { success: false; error: string }> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }
  if (!isPaystackConfigured()) return { success: false, error: NOT_CONFIGURED }
  const { community } = ctx.value

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user?.email) return { success: false, error: 'Your account has no email address.' }

  const reference = `fs-card-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
  try {
    const res = await initializeTransaction({
      email: user.email,
      amount: CARD_CAPTURE_KOBO,
      reference,
      callback_url: `${appUrl()}/api/billing/callback?slug=${community.slug}`,
      channels: ['card'],
      metadata: { kind: 'billing_card', community_id: community.id, user_id: user.id },
    })
    return { success: true, url: res.authorization_url }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Could not start card setup.' }
  }
}

/**
 * (Re)create the platform subscription for a community using the owner's stored
 * card. First charge is deferred to the trial end when it's still in the future.
 */
async function ensureSubscription(community: Community): Promise<void> {
  const owner = await prisma.profile.findUnique({
    where: { id: community.owner_id },
    select: { paystack_customer_code: true, paystack_authorization_code: true },
  })
  if (!owner?.paystack_customer_code || !owner.paystack_authorization_code) return

  const planCode = subscriptionPlanCode(toPlanId(community.plan), community.plan_interval === 'yearly' ? 'yearly' : 'monthly')
  if (!planCode) throw new Error('This plan is not configured for billing yet.')

  // Cancel any existing subscription before creating a fresh one.
  if (community.subscription_ref && community.subscription_token) {
    try {
      await disableSubscription({ code: community.subscription_ref, token: community.subscription_token })
    } catch {
      // Already inactive — ignore and continue.
    }
  }

  const startDate =
    community.trial_ends_at && community.trial_ends_at.getTime() > Date.now()
      ? community.trial_ends_at.toISOString()
      : undefined

  const sub = await createSubscription({
    customer: owner.paystack_customer_code,
    plan: planCode,
    authorization: owner.paystack_authorization_code,
    start_date: startDate,
  })

  await prisma.community.update({
    where: { id: community.id },
    data: {
      subscription_ref: sub.subscription_code,
      subscription_token: sub.email_token,
      subscription_status: 'active',
    },
  })
}

/** Finalize card capture from the Paystack redirect, then start the subscription. */
export async function finalizeCardSetup(reference: string, communityId?: string): Promise<Result> {
  const ctx = await requireCommunityAdmin(communityId)
  if (!ctx.ok) return { success: false, error: ctx.error }
  if (!isPaystackConfigured()) return { success: false, error: NOT_CONFIGURED }
  const { community } = ctx.value

  try {
    const tx = await verifyTransaction(reference)
    if (tx.status !== 'success' || !tx.authorization?.authorization_code) {
      return { success: false, error: 'Card could not be verified. Please try again.' }
    }

    await prisma.profile.update({
      where: { id: community.owner_id },
      data: {
        paystack_customer_code: tx.customer.customer_code,
        paystack_authorization_code: tx.authorization.authorization_code,
        card_last4: tx.authorization.last4,
        card_brand: tx.authorization.brand,
      },
    })

    // Reverse the tiny verification charge; non-fatal if it can't be refunded.
    try {
      await refundTransaction(reference)
    } catch {
      /* ignore */
    }

    const fresh = await prisma.community.findUnique({ where: { id: community.id } })
    if (fresh) await ensureSubscription(fresh)
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Could not save your card.' }
  }

  revalidatePath('/[communitySlug]/community', 'page')
  return { success: true }
}

const changePlanSchema = z.object({
  plan: z.enum(PLAN_IDS),
  interval: z.enum(PLAN_INTERVALS),
})

/** Switch plan/interval; re-subscribes on the new plan and re-tiers the payout fee. */
export async function changePlan(input: z.infer<typeof changePlanSchema>): Promise<Result> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { community } = ctx.value

  const parsed = changePlanSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: 'Invalid plan selection.' }
  const { plan, interval } = parsed.data

  try {
    await prisma.community.update({
      where: { id: community.id },
      data: { plan, plan_interval: interval },
    })

    // Keep the payout subaccount's fee in step with the new plan.
    if (community.paystack_subaccount_code && isPaystackConfigured()) {
      try {
        await updateSubaccount(community.paystack_subaccount_code, {
          percentage_charge: transactionFeePct(plan),
        })
      } catch {
        /* non-fatal */
      }
    }

    // If a card is on file, move the subscription onto the new plan now.
    const fresh = await prisma.community.findUnique({ where: { id: community.id } })
    const owner = fresh
      ? await prisma.profile.findUnique({
          where: { id: fresh.owner_id },
          select: { paystack_authorization_code: true },
        })
      : null
    if (fresh && owner?.paystack_authorization_code && isPaystackConfigured()) {
      await ensureSubscription(fresh)
    }
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Could not change plan.' }
  }

  revalidatePath('/[communitySlug]/community', 'page')
  revalidatePath('/[communitySlug]', 'page')
  return { success: true }
}

/** Cancel the platform subscription. Access continues until the period ends. */
export async function cancelSubscription(): Promise<Result> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const { community } = ctx.value

  try {
    if (community.subscription_ref && community.subscription_token && isPaystackConfigured()) {
      try {
        await disableSubscription({ code: community.subscription_ref, token: community.subscription_token })
      } catch {
        /* already inactive */
      }
    }
    await prisma.community.update({
      where: { id: community.id },
      data: { subscription_status: 'canceled' },
    })
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Could not cancel.' }
  }

  revalidatePath('/[communitySlug]/community', 'page')
  return { success: true }
}
