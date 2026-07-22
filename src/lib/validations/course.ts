import { z } from 'zod'

export const COURSE_CATEGORIES = [
  'Business',
  'Design',
  'Development',
  'Marketing',
  'Photography',
  'Music',
  'Finance',
  'Personal Development',
  'Other',
] as const

export const createCourseSchema = z.object({
  title: z
    .string()
    .min(5, { message: 'Title must be at least 5 characters' })
    .max(120, { message: 'Title must be under 120 characters' }),
  description: z
    .string()
    .min(20, { message: 'Description must be at least 20 characters' })
    .max(2000, { message: 'Description must be under 2000 characters' }),
  price_ngn: z
    .number({ error: 'Enter a valid price' })
    .int({ message: 'Price must be a whole number' })
    .min(0, { message: 'Price cannot be negative' })
    .max(10_000_000, { message: 'Price seems too high' }),
  category: z.string().optional(),
  slug: z
    .string()
    .regex(/^[a-z0-9-]+$/, { message: 'Slug may only contain lowercase letters, numbers, and hyphens' })
    .optional(),
  unlock_level: z
    .number({ error: 'Enter a valid level' })
    .int()
    .min(1, { message: 'Level must be at least 1' })
    .max(9, { message: 'Level must be 9 or lower' })
    .optional(),
  sort_order: z.number().int().min(0).optional(),
})

export const updateCourseSchema = createCourseSchema.partial().extend({
  id: z.string().uuid(),
})

export const moduleSchema = z.object({
  title: z
    .string()
    .min(2, { message: 'Module title must be at least 2 characters' })
    .max(100, { message: 'Module title must be under 100 characters' }),
})

export const lessonSchema = z.object({
  title: z
    .string()
    .min(2, { message: 'Lesson title must be at least 2 characters' })
    .max(120, { message: 'Lesson title must be under 120 characters' }),
  description: z.string().max(500).optional(),
  is_preview: z.boolean().default(false),
})

export type CreateCourseInput = z.infer<typeof createCourseSchema>
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>
export type ModuleInput = z.infer<typeof moduleSchema>
export type LessonInput = z.infer<typeof lessonSchema>
