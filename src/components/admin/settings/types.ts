import type { CommunityLink } from '@/lib/community-links'

/** Serializable community-settings snapshot passed from the server into the Settings modal. */
export type CommunitySettings = {
  id: string
  name: string
  slug: string
  description: string | null
  isPrivate: boolean
  iconPath: string | null
  coverImagePath: string | null
  /** Sidebar card links (Start Here, …). */
  links: CommunityLink[]
  rules: string | null
  keywords: string | null
  doorsOpen: boolean
  pricingType: string
  priceKobo: number
  chatUnlockLevel: number
  postMinLevel: number
  visibleTabs: string[] | null
  discoveryListed: boolean
  discoveryCategory: string | null
  affiliatePct: number
  /** Platform plan: 'basic' | 'pro'. Gates custom URL + affiliates. */
  plan: string
  /** Run by Flag School (creators' network): no billing or payouts. */
  isPlatformOwned: boolean
  /** Payouts: whether a payout bank (Paystack transfer recipient) is connected + its display info. */
  payoutConnected: boolean
  payoutBusinessName: string | null
  payoutAccountName: string | null
  payoutAccountNumber: string | null
  payoutBankCode: string | null
  /** Billing snapshot (owner's card + subscription) for the Billing tab. */
  planInterval: string
  subscriptionStatus: string | null
  trialEndsAt: string | null
  cardLast4: string | null
  cardBrand: string | null
  hasCard: boolean
  paystackConfigured: boolean
  ownerEmail: string | null
  /** This admin's per-community notification toggles (null = never set). */
  notifPrefs: Record<string, boolean> | null
  /** The viewer's own id, so the Team tab can tell "you" apart. */
  viewerId: string
}

export type SettingsTabKey =
  | 'dashboard'
  | 'discovery'
  | 'invite'
  | 'team'
  | 'general'
  | 'payouts'
  | 'pricing'
  | 'affiliates'
  | 'plugins'
  | 'community'
  | 'notifications'
  | 'billing'

/** Community navigation tabs an admin can show/hide. Community + About are always visible. */
export const TOGGLEABLE_TABS: { key: string; label: string }[] = [
  { key: 'classroom', label: 'Classroom' },
  { key: 'calendar', label: 'Calendar' },
  { key: 'members', label: 'Members' },
  { key: 'map', label: 'Map' },
  { key: 'leaderboards', label: 'Leaderboards' },
]

/** `ownerOnly` tabs (money) are hidden from admins; the actions enforce it too. */
export const SETTINGS_TABS: { key: SettingsTabKey; label: string; ownerOnly?: boolean }[] = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'discovery', label: 'Discovery' },
  { key: 'invite', label: 'Invite' },
  { key: 'team', label: 'Team' },
  { key: 'general', label: 'General' },
  { key: 'payouts', label: 'Payouts', ownerOnly: true },
  { key: 'pricing', label: 'Pricing', ownerOnly: true },
  { key: 'affiliates', label: 'Affiliates', ownerOnly: true },
  { key: 'plugins', label: 'Plugins' },
  { key: 'community', label: 'Community' },
  { key: 'notifications', label: 'Notifications' },
  { key: 'billing', label: 'Billing', ownerOnly: true },
]
