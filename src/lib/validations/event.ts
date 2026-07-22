import { z } from 'zod'

export const eventSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  description: z.string().trim().max(5000).optional().nullable(),
  location: z.string().trim().max(500).optional().nullable(),
  // ISO datetime strings from <input type="datetime-local"> (interpreted as UTC by the action).
  startsAt: z.string().min(1, 'Start time is required'),
  endsAt: z.string().optional().nullable(),
})

export type EventInput = z.infer<typeof eventSchema>
