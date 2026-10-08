import { z } from 'zod'

export const TEACHING_RULES_MAX = 2000

/** Admin-editable Co-Host settings. */
export const cohostSettingsSchema = z.object({
  enabled: z.boolean(),
  displayName: z.string().trim().min(2, 'Name must be at least 2 characters').max(30),
  teachingRules: z.string().trim().max(TEACHING_RULES_MAX).nullable(),
  defaultVisibility: z.enum(['private', 'public']),
  allowPublicAnswers: z.boolean(),
  minLevelToAsk: z.number().int().min(1).max(9),
})

export type CohostSettingsInput = z.infer<typeof cohostSettingsSchema>
