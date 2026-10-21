import { z } from 'zod'

/** A staff action on one community. A reason is mandatory — it's the audit trail. */
export const moderationSchema = z.object({
  communityId: z.string().uuid('Invalid community.'),
  reason: z.string().trim().min(5, 'Give a reason (at least 5 characters).').max(500),
})

export type ModerationInput = z.infer<typeof moderationSchema>

export const disburseSchema = z.object({
  communityId: z.string().uuid('Invalid community.'),
})
