import { z } from 'zod'

/** Reserved handles that would collide with app routes or be confusing. */
export const RESERVED_HANDLES = new Set([
  'admin', 'settings', 'community', 'classroom', 'calendar', 'members',
  'leaderboards', 'about', 'discover', 'login', 'signup', 'chat', 'u',
  'api', 'courses', 'learn', 'dashboard', 'flag-skool', 'support', 'help',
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

export const accountSchema = z.object({
  timezone: z.string().trim().min(1).max(64),
  onlineVisible: z.boolean(),
})
