import { z } from 'zod'

// Same limits as Skool's "Add event" form.
export const EVENT_TITLE_MAX = 30
export const EVENT_DESCRIPTION_MAX = 300

export const eventSchema = z.object({
  title: z.string().trim().min(1, 'Give the event a title').max(EVENT_TITLE_MAX, `Title must be ${EVENT_TITLE_MAX} characters or fewer`),
  description: z
    .string()
    .trim()
    .max(EVENT_DESCRIPTION_MAX, `Description must be ${EVENT_DESCRIPTION_MAX} characters or fewer`)
    .optional()
    .nullable(),
  location: z.string().trim().max(500).optional().nullable(),
  // ISO instants; the form converts the chosen date, time and timezone to UTC.
  startsAt: z.string().min(1, 'Start time is required'),
  endsAt: z.string().optional().nullable(),
  // Public URL returned by uploadCommunityAsset (kind "event").
  coverUrl: z.string().url().max(1000).optional().nullable(),
})

export type EventInput = z.infer<typeof eventSchema>
