import { z } from 'zod'
import { communityLinksSchema } from '@/lib/community-links'

// Keep in sync with NON_COMMUNITY_SEGMENTS in middleware.ts — a community slug
// must never shadow an app route at the root path.
export const RESERVED_COMMUNITY_SLUGS = new Set([
  'admin', 'api', 'about', 'discover', 'create', 'login', 'signup', 'settings',
  'dashboard', 'learn', 'onboarding', 'u', '_next',
  'community', 'classroom', 'calendar', 'members', 'leaderboards', 'chat', 'map',
  'auth', 'forgot-password', 'reset-password',
  'opengraph-image', 'twitter-image', 'apple-icon', 'icon',
  'platform',
  // Platform-owned community (see lib/creators-network.ts) — no tenant may claim it.
  'creators-network',
  'oauth', 'mcp',
])

/** Partial community-settings patch. Every field is optional so tabs can save independently. */
export const communitySettingsSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(50).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{3,40}$/, 'URL: 3–40 chars, lowercase, numbers, hyphens')
    .refine((s) => !RESERVED_COMMUNITY_SLUGS.has(s), 'That URL is reserved')
    .optional(),
  isPrivate: z.boolean().optional(),
  rules: z.string().trim().max(5000).nullable().optional(),
  keywords: z.string().trim().max(120).nullable().optional(),
  doorsOpen: z.boolean().optional(),
  pricingType: z.enum(['free', 'subscription', 'freemium', 'tiers', 'onetime']).optional(),
  priceKobo: z.number().int().min(0).max(100_000_000).optional(),
  chatUnlockLevel: z.number().int().min(1).max(9).optional(),
  postMinLevel: z.number().int().min(1).max(9).optional(),
  visibleTabs: z.array(z.string()).optional(),
  discoveryListed: z.boolean().optional(),
  discoveryCategory: z.string().trim().max(50).nullable().optional(),
  affiliatePct: z.number().int().min(0).max(50).optional(),
  iconPath: z.string().nullable().optional(),
  coverImagePath: z.string().nullable().optional(),
  /** Sidebar card links (Start Here, …). */
  links: communityLinksSchema.optional(),
})

export type CommunitySettingsInput = z.infer<typeof communitySettingsSchema>

export const CATEGORY_EMOJIS = ['💬', '📌', '🎉', '❓', '📚', '🔥', '💡', '🏆', '🤝', '📣'] as const

export const categorySchema = z.object({
  name: z.string().trim().min(1).max(40),
  emoji: z.string().max(8).nullable().optional(),
  adminOnly: z.boolean().optional(),
})
