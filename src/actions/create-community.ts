'use server'

import { z } from 'zod'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { createClient } from '@/lib/supabase/server'
import { slugify } from '@/lib/utils'
import { RESERVED_COMMUNITY_SLUGS } from '@/lib/validations/community'
import { PLAN_IDS, PLAN_INTERVALS, TRIAL_DAYS } from '@/lib/plans'
import { syncCreatorsNetworkMembership } from '@/lib/creators-network-sync'

type CreateResult = { success: true; slug: string } | { success: false; error: string }

const createCommunitySchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(50),
  plan: z.enum(PLAN_IDS),
  interval: z.enum(PLAN_INTERVALS),
})

export type CreateCommunityInput = z.infer<typeof createCommunitySchema>

/** Default feed categories every new community starts with (mirrors the seed). */
const DEFAULT_CATEGORIES = [
  { name: 'Announcements', slug: 'announcements', emoji: '📌', admin_only_posting: true },
  { name: 'General', slug: 'general', emoji: '💬', admin_only_posting: false },
  { name: 'Wins', slug: 'wins', emoji: '🎉', admin_only_posting: false },
  { name: 'Questions', slug: 'questions', emoji: '❓', admin_only_posting: false },
  { name: 'Resources', slug: 'resources', emoji: '📚', admin_only_posting: false },
] as const

const MAX_SLUG_ATTEMPTS = 50

/**
 * Turn a group name into a URL slug that's valid, unused, and not reserved.
 * Falls back to a short random suffix if the base collides.
 */
async function resolveUniqueSlug(name: string): Promise<string | null> {
  const base = slugify(name).slice(0, 32).replace(/^-+|-+$/g, '') || 'community'

  for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt++) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`
    if (candidate.length < 3 || RESERVED_COMMUNITY_SLUGS.has(candidate)) continue

    const taken = await prisma.community.findUnique({ where: { slug: candidate }, select: { id: true } })
    if (!taken) return candidate
  }
  return null
}

/**
 * Create a new community owned by the signed-in user. The community goes live
 * immediately on a 14-day free trial (Skool's real behavior — no upfront charge).
 * The plan sets the trial + transaction-fee tier; the recurring Paystack charge
 * is captured in Phase C, so here we mark the subscription `trialing` and defer
 * the live card capture when Paystack isn't configured (keys are placeholders).
 */
export async function createCommunity(input: CreateCommunityInput): Promise<CreateResult> {
  const parsed = createCommunitySchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' }
  }
  const { name, plan, interval } = parsed.data

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'You must be signed in to create a community.' }

  const slug = await resolveUniqueSlug(name)
  if (!slug) return { success: false, error: 'Could not generate a URL for that name. Try a different name.' }

  const trialEndsAt = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000)

  try {
    await prisma.$transaction(async (tx) => {
      const community = await tx.community.create({
        data: {
          slug,
          name,
          owner_id: user.id,
          is_private: false,
          pricing_type: 'free',
          price_kobo: 0,
          plan,
          plan_interval: interval,
          trial_ends_at: trialEndsAt,
          subscription_status: 'trialing',
          // A brand-new community isn't listed in Discover until the owner opts in.
          discovery_listed: false,
        },
        select: { id: true },
      })

      await tx.communityAdmin.create({
        data: { community_id: community.id, user_id: user.id, role: 'owner' },
      })

      await tx.membership.create({
        data: { community_id: community.id, user_id: user.id, status: 'active' },
      })

      const categories: Prisma.PostCategoryCreateManyInput[] = DEFAULT_CATEGORIES.map((c, i) => ({
        community_id: community.id,
        name: c.name,
        slug: c.slug,
        emoji: c.emoji,
        sort_order: i,
        admin_only_posting: c.admin_only_posting,
      }))
      await tx.postCategory.createMany({ data: categories })
    })
  } catch {
    return { success: false, error: 'Could not create the community. Please try again.' }
  }

  // Every community owner joins the private creators' network. Outside the
  // create transaction and non-fatal: the network is a perk, never a blocker.
  try {
    await syncCreatorsNetworkMembership(prisma, user.id)
  } catch (err) {
    console.error('[createCommunity] creators network sync failed', err instanceof Error ? err.message : err)
  }

  // Phase C wires the recurring Paystack subscription + card capture. Until live
  // keys land, the community stays on its trial with no charge — kept out of the
  // create transaction so a payments hiccup never blocks community creation.

  return { success: true, slug }
}
