import { z } from 'zod'

/** How members gain access to a course (Skool's course access model). */
export const ACCESS_TYPES = ['open', 'level', 'buy', 'time', 'private'] as const
export type AccessType = (typeof ACCESS_TYPES)[number]

export const ACCESS_TYPE_META: Record<AccessType, { icon: string; title: string; description: string }> = {
  open: { icon: '🌍', title: 'Open', description: 'Every member can access this course.' },
  level: { icon: '🏆', title: 'Level', description: 'Unlocks when a member reaches a level.' },
  buy: { icon: '💳', title: 'Buy', description: 'Members pay a one-time price to unlock.' },
  time: { icon: '⏳', title: 'Time', description: 'Unlocks a number of days after joining.' },
  private: { icon: '🔒', title: 'Private', description: 'Hidden — you grant access manually.' },
}

export const adminCourseSchema = z
  .object({
    title: z.string().trim().min(5, 'Title must be at least 5 characters').max(120),
    description: z.string().trim().min(20, 'Description must be at least 20 characters').max(2000),
    accessType: z.enum(ACCESS_TYPES),
    unlockLevel: z.number().int().min(1).max(9).optional(),
    priceNgn: z.number().int().min(0).max(10_000_000).optional(),
    unlockAfterDays: z.number().int().min(1).max(365).optional(),
    coverUrl: z.string().nullable().optional(),
    published: z.boolean().optional(),
  })
  // Each access type requires its own companion field.
  .refine((v) => v.accessType !== 'level' || (v.unlockLevel ?? 0) >= 1, {
    message: 'Choose the level that unlocks this course.',
    path: ['unlockLevel'],
  })
  .refine((v) => v.accessType !== 'buy' || (v.priceNgn ?? 0) > 0, {
    message: 'Enter a price above zero.',
    path: ['priceNgn'],
  })
  .refine((v) => v.accessType !== 'time' || (v.unlockAfterDays ?? 0) >= 1, {
    message: 'Enter how many days after joining this unlocks.',
    path: ['unlockAfterDays'],
  })

export type AdminCourseInput = z.infer<typeof adminCourseSchema>
