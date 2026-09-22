import { z } from 'zod'

export const POST_TITLE_MAX = 200
export const POST_BODY_MAX = 20_000
export const COMMENT_BODY_MAX = 10_000

const postFields = z.object({
  title: z
    .string()
    .trim()
    .max(POST_TITLE_MAX)
    .optional()
    .transform((v) => (v ? v : undefined)),
  body: z.string().trim().max(POST_BODY_MAX),
  categoryId: z.string().uuid().optional().nullable(),
  // Checked item by item in the action (toPostMedia), which knows the community.
  media: z.array(z.unknown()).default([]),
})

/** A post needs words or an attachment; an image on its own is a fine post. */
const hasContent = (post: { body: string; media: unknown[] }) => post.body.length > 0 || post.media.length > 0
const EMPTY_POST = { message: 'Write something first.', path: ['body'] }

export const createPostSchema = postFields.refine(hasContent, EMPTY_POST)

export type CreatePostInput = z.infer<typeof createPostSchema>

export const updatePostSchema = postFields
  .omit({ media: true })
  .extend({ postId: z.string().uuid(), body: z.string().trim().min(1, 'Write something first.').max(POST_BODY_MAX) })

export const createCommentSchema = z.object({
  postId: z.string().uuid(),
  parentId: z.string().uuid().optional().nullable(),
  body: z.string().trim().min(1, 'Write a comment first.').max(COMMENT_BODY_MAX),
})

export type CreateCommentInput = z.infer<typeof createCommentSchema>
