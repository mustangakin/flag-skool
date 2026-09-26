import { z } from 'zod'
import { toSafeLink } from '@/lib/links'
import { parseVideoUrl } from '@/lib/about-media'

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

/** Uploaded lesson video in the private `videos` bucket: `<userId>/<lessonId>-<ms>.<ext>`. */
export const LESSON_VIDEO_PATH = /^[0-9a-f-]{36}\/([0-9a-f-]{36})-\d+\.[a-z0-9]+$/
/** Resource file in the private `lesson-resources` bucket: `<lessonId>/<ms>-<name>`. */
export const LESSON_RESOURCE_PATH = /^([0-9a-f-]{36})\/\d+-[A-Za-z0-9._-]{1,200}$/

/** Folder created automatically for a course's first page; the sidebar hides its header. */
export const DEFAULT_MODULE_TITLE = 'Course Content'

export const LESSON_PAGE_LIMITS = {
  title: 120,
  contentHtml: 200_000,
  transcript: 100_000,
  resources: 20,
  resourceTitle: 120,
} as const

const resourceTitle = z.string().trim().min(1, 'Give the resource a name.').max(LESSON_PAGE_LIMITS.resourceTitle)

const lessonResourceSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('link'),
    title: resourceTitle,
    url: z
      .string()
      .transform((v) => toSafeLink(v))
      .refine((v): v is string => v !== null, 'Resource links must be http(s) URLs.'),
  }),
  z.object({
    type: z.literal('file'),
    title: resourceTitle,
    url: z.string().regex(LESSON_RESOURCE_PATH, 'Invalid resource file.'),
  }),
])

/** What the classroom page editor saves. Validated again inside saveLessonPage. */
export const lessonPageSchema = z.object({
  title: z.string().trim().min(1, 'Give the page a title.').max(LESSON_PAGE_LIMITS.title),
  content_html: z.string().max(LESSON_PAGE_LIMITS.contentHtml, 'This page is too long.').default(''),
  video_url: z
    .string()
    .trim()
    .max(2048)
    .refine(
      (v) => v === '' || parseVideoUrl(v) !== null || LESSON_VIDEO_PATH.test(v),
      'Use a YouTube, Loom, Vimeo or Wistia link, or upload a video.',
    )
    .default(''),
  published: z.boolean().default(true),
  transcript: z.string().max(LESSON_PAGE_LIMITS.transcript, 'The transcript is too long.').optional(),
  resources: z.array(lessonResourceSchema).max(LESSON_PAGE_LIMITS.resources).optional(),
})

export type LessonPageInput = z.input<typeof lessonPageSchema>

export type CreateCourseInput = z.infer<typeof createCourseSchema>
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>
export type ModuleInput = z.infer<typeof moduleSchema>
export type LessonInput = z.infer<typeof lessonSchema>
