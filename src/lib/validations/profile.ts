import { z } from 'zod'

/** Reserved handles that would collide with app routes or be confusing. */
export const RESERVED_HANDLES = new Set([
  'admin', 'settings', 'community', 'classroom', 'calendar', 'members',
  'leaderboards', 'about', 'discover', 'login', 'signup', 'chat', 'u',
  'api', 'courses', 'learn', 'dashboard', 'flag-skool', 'support', 'help',
  // The AI assistant is mentioned as @cohost; no member may take these.
  'cohost', 'co-host', 'assistant', 'flagskool',
])

const urlField = z
  .string()
  .trim()
  .url({ message: 'Enter a valid URL' })
  .optional()
  .or(z.literal(''))
  .transform((v) => (v ? v : null))

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(1, 'Name is required').max(80),
  handle: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{3,30}$/, 'Handle must be 3–30 chars: lowercase letters, numbers, hyphens')
    .refine((h) => !RESERVED_HANDLES.has(h), 'That handle is reserved')
    .optional()
    .or(z.literal(''))
    .transform((v) => (v ? v : null)),
  bio: z.string().trim().max(300).optional().or(z.literal('')).transform((v) => (v ? v : null)),
  location: z.string().trim().max(120).optional().or(z.literal('')).transform((v) => (v ? v : null)),
  website: urlField,
  twitter: urlField,
  instagram: urlField,
  youtube: urlField,
  linkedin: urlField,
})

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>

export const SOCIAL_LINK_KEYS = ['website', 'twitter', 'instagram', 'youtube', 'linkedin'] as const

/** New members finish onboarding only once their profile has at least one social link. */
export function hasSocialLink(values: Partial<Record<(typeof SOCIAL_LINK_KEYS)[number], string | null>>): boolean {
  return SOCIAL_LINK_KEYS.some((key) => Boolean(values[key]?.trim()))
}

export const SOCIAL_LINK_REQUIRED = 'Add at least one social link to finish setting up your profile.'

export const accountSchema = z.object({
  timezone: z.string().trim().min(1).max(64),
  onlineVisible: z.boolean(),
})

/** The word a member types to confirm deleting their account. */
export const DELETE_ACCOUNT_CONFIRM = 'DELETE'

export const deleteAccountSchema = z.object({
  confirm: z.string().trim().refine((v) => v === DELETE_ACCOUNT_CONFIRM, `Type ${DELETE_ACCOUNT_CONFIRM} to confirm`),
})

/** Display name shown on posts and comments left by a deleted account. */
export const DELETED_MEMBER_NAME = 'Deleted member'

/** Unique, non-identifying handle for a deleted account (handles are unique). */
export function deletedHandle(userId: string): string {
  return `deleted-${userId.replace(/-/g, '').slice(0, 12)}`
}
