import { z } from 'zod'

export const progressSchema = z.object({
  lessonId: z.string().uuid(),
  progressSeconds: z.number().int().min(0).max(86400),
  completed: z.boolean(),
})

export type ProgressInput = z.infer<typeof progressSchema>
