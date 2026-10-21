import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import {
  getCommunityBySlug,
  getCommunityAdminRole,
  getUserCommunities,
  mergeUserCommunities,
  isActiveMember,
} from '@/lib/community'
import { computeLevel } from '@/lib/gamification'
import { isPaystackConfigured } from '@/lib/paystack'
import { CommunityTopNav } from '@/components/community/community-top-nav'
import { CommunityTabs } from '@/components/community/community-tabs'
import { CommunityRail } from '@/components/community/community-rail'
import { MobileTabBar } from '@/components/layout/mobile-tab-bar'
import { TrialBanner } from '@/components/community/trial-banner'
import { PresencePing } from '@/components/community/presence-ping'
import { SettingsModal } from '@/components/admin/settings/settings-modal'
import { TOGGLEABLE_TABS, type CommunitySettings } from '@/components/admin/settings/types'
import { parseCommunityLinks } from '@/lib/community-links'
import { can } from '@/lib/community-roles'

// Login-gated pages: keep them out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } }

/** Whole days remaining until a date (impurity kept out of the render body). */
function daysUntil(when: Date | null): number | null {
  if (!when) return null
  return Math.ceil((when.getTime() - Date.now()) / 86_400_000)
}

export default async function CommunityLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ communitySlug: string }>
}) {
  const { communitySlug } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }))

  if (!user) redirect(`/login?redirectTo=/${communitySlug}/community`)

  const community = await getCommunityBySlug(communitySlug)
  if (!community) redirect('/')

  const [profile, membership] = await Promise.all([
    prisma.profile.findUnique({ where: { id: user.id } }),
    prisma.membership.findUnique({
      where: { community_id_user_id: { community_id: community.id, user_id: user.id } },
    }),
  ])

  // Non-members land on the public about page to join.
  if (!isActiveMember(membership)) redirect(`/${community.slug}`)

  const adminRole = await getCommunityAdminRole(community, user.id)
  // Moderators moderate in place; only admins and the owner get Settings.
  const isAdmin = can(adminRole, 'manage')
  const isOwner = can(adminRole, 'manageMoney')

  // Communities for the switcher dropdown (member of) and the left rail
  // (everything you belong to — owned + joined, so created ones show too).
  const groups = await getUserCommunities(user.id)
  const memberOf = groups.memberOf
  const railCommunities = mergeUserCommunities(groups)
  const hasRail = railCommunities.length > 0

  // This admin's saved notification toggles, if any (owners may lack a row).
  const adminRow = isAdmin
    ? await prisma.communityAdmin.findUnique({
        where: { community_id_user_id: { community_id: community.id, user_id: user.id } },
        select: { notif_prefs: true },
      })
    : null
  const notifPrefs = (adminRow?.notif_prefs as Record<string, boolean> | null) ?? null

  // Owner's saved card (for the owner-only Billing tab).
  const ownerCard = isOwner
    ? await prisma.profile.findUnique({
        where: { id: community.owner_id },
        select: { card_last4: true, card_brand: true, paystack_authorization_code: true },
      })
    : null

  // visible_tabs null = all shown; otherwise it lists the visible toggleable keys,
  // so any toggleable key NOT in the list is hidden.
  const visibleTabs = community.visible_tabs as string[] | null
  const hiddenTabKeys =
    visibleTabs === null
      ? []
      : TOGGLEABLE_TABS.map((t) => t.key).filter((key) => !visibleTabs.includes(key))

  const settings: CommunitySettings = {
    id: community.id,
    name: community.name,
    slug: community.slug,
    description: community.description,
    isPrivate: community.is_private,
    iconPath: community.icon_path,
    coverImagePath: community.cover_image_path,
    links: parseCommunityLinks(community.links),
    rules: community.rules,
    keywords: community.keywords,
    doorsOpen: community.doors_open,
    pricingType: community.pricing_type,
    priceKobo: community.price_kobo,
    chatUnlockLevel: community.chat_unlock_level,
    postMinLevel: community.post_min_level,
    visibleTabs: (community.visible_tabs as string[] | null) ?? null,
    discoveryListed: community.discovery_listed,
    discoveryCategory: community.discovery_category,
    affiliatePct: community.affiliate_pct,
    plan: community.plan,
    isPlatformOwned: community.is_platform_owned,
    payoutConnected: Boolean(community.payout_recipient_code),
    // Bank details only reach the owner's browser.
    payoutBusinessName: isOwner ? community.payout_business_name : null,
    payoutAccountName: isOwner ? community.payout_account_name : null,
    payoutAccountNumber: isOwner ? community.payout_account_number : null,
    payoutBankCode: isOwner ? community.payout_bank_code : null,
    planInterval: community.plan_interval,
    subscriptionStatus: community.subscription_status,
    trialEndsAt: community.trial_ends_at ? community.trial_ends_at.toISOString() : null,
    cardLast4: ownerCard?.card_last4 ?? null,
    cardBrand: ownerCard?.card_brand ?? null,
    hasCard: Boolean(ownerCard?.paystack_authorization_code),
    paystackConfigured: isPaystackConfigured(),
    ownerEmail: user.email ?? null,
    notifPrefs,
    viewerId: user.id,
  }

  // Trial nudge for the owner (it links to Billing): still on trial with time left.
  const trialDaysLeft = daysUntil(community.trial_ends_at)
  const showTrialBanner =
    isOwner &&
    !community.is_platform_owned &&
    community.subscription_status !== 'active' &&
    community.subscription_status !== 'canceled' &&
    trialDaysLeft !== null &&
    trialDaysLeft > 0

  return (
    <div className={`min-h-screen bg-bg ${hasRail ? 'lg:pl-16' : ''}`}>
      <PresencePing />
      {hasRail && <CommunityRail communities={railCommunities} activeSlug={community.slug} />}
      <CommunityTopNav
        user={{
          id: user.id,
          name: profile?.full_name ?? 'Member',
          handle: profile?.handle ?? null,
          avatarUrl: profile?.avatar_url ?? null,
          level: computeLevel(profile?.points ?? 0),
          isAdmin,
        }}
        community={{ name: community.name, slug: community.slug, iconPath: community.icon_path }}
        memberCommunities={memberOf}
      />
      {community.status === 'flagged' && (
        <div role="status" className="border-b border-danger/30 bg-danger/10 px-4 py-2.5 text-center text-sm text-danger">
          This community is under review by Flag Skool. New joins and payouts are paused.
        </div>
      )}
      {showTrialBanner && trialDaysLeft !== null && (
        <TrialBanner slug={community.slug} daysLeft={trialDaysLeft} />
      )}
      <CommunityTabs slug={community.slug} hiddenKeys={hiddenTabKeys} />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 md:py-8">{children}</main>
      <MobileTabBar slug={community.slug} hiddenKeys={hiddenTabKeys} />
      {isAdmin && adminRole && <SettingsModal community={settings} role={adminRole} />}
    </div>
  )
}
