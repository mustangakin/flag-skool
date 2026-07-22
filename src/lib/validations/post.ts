import { z } from 'zod'

export const POST_TITLE_MAX = 200
export const POST_BODY_MAX = 20_000
export const COMMENT_BODY_MAX = 10_000

export const createPostSchema = z.object({
  title: z
    .string()
    .trim()
    .max(POST_TITLE_MAX)
    .optional()
    .transform((v) => (v ? v : undefined)),
  body: z.string().trim().min(1, 'Write something first.').max(POST_BODY_MAX),
  categoryId: z.string().uuid().optional().nullable(),
})

export type CreatePostInput = z.infer<typeof createPostSchema>

export const updatePostSchema = createPostSchema.extend({
  postId: z.string().uuid(),
})

export const createCommentSchema = z.object({
  postId: z.string().uuid(),
  parentId: z.string().uuid().optional().nullable(),
  body: z.string().trim().min(1, 'Write a comment first.').max(COMMENT_BODY_MAX),
})

export type CreateCommentInput = z.infer<typeof createCommentSchema>
