'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getCurrentCommunity } from '@/lib/community'
import { ensureProfile } from '@/lib/profile'
import { canAcceptNewMembers } from '@/lib/community-status'

type JoinResult = { success: true } | { success: false; error: string }

/**
 * Join the primary community for free. Only valid when the community's price is
 * zero — paid joins go through Paystack (see initializeMembershipPayment). The
 * webhook remains the source of truth for paid memberships.
 */
export async function joinFree(): Promise<JoinResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: 'You must be signed in to join.' }
  }

  // Self-heal: guarantee the profiles row (FK target of memberships.user_id)
  // exists — accounts created before profile creation was fixed may be missing it.
  const profile = await ensureProfile(user.id, user.user_metadata?.full_name as string | undefined)
  if (!profile.ok) {
    console.error('[joinFree] ensureProfile failed', profile.error)
    return { success: false, error: 'Could not join right now. Please try again.' }
  }

  const community = await getCurrentCommunity()
  if (!community) {
    return { success: false, error: 'Community not found.' }
  }

  if (!canAcceptNewMembers(community)) {
    return { success: false, error: 'This community is not accepting new members right now.' }
  }

  if (community.price_kobo > 0) {
    return { success: false, error: 'This community requires payment to join.' }
  }

  try {
    await prisma.membership.upsert({
      where: {
        community_id_user_id: { community_id: community.id, user_id: user.id },
      },
      update: { status: 'active' },
      create: { community_id: community.id, user_id: user.id, status: 'active' },
    })
  } catch (err) {
    console.error('[joinFree] membership upsert failed', err)
    return { success: false, error: 'Could not join right now. Please try again.' }
  }

  revalidatePath('/[communitySlug]/community', 'page')
  return { success: true }
}
