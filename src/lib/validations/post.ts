import { z } from 'zod'

export const POST_TITLE_MAX = 200
export const POST_BODY_MAX = 20_000
export const COMMENT_BODY_MAX = 10_000

export const POLL_OPTION_MAX = 100
export const POLL_OPTIONS_MIN = 2
export const POLL_OPTIONS_MAX = 10

export const pollOptionSchema = z
  .string()
  .trim()
  .min(1, 'Option cannot be empty')
  .max(POLL_OPTION_MAX, `Option cannot exceed ${POLL_OPTION_MAX} characters`)

export const pollInputSchema = z.object({
  options: z
    .array(pollOptionSchema)
    .min(POLL_OPTIONS_MIN, `A poll must have at least ${POLL_OPTIONS_MIN} options`)
    .max(POLL_OPTIONS_MAX, `A poll cannot have more than ${POLL_OPTIONS_MAX} options`),
})

export type PollInput = z.infer<typeof pollInputSchema>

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
  poll: pollInputSchema.optional().nullable(),
})

/** A post needs words, an attachment, or a poll. */
const hasContent = (post: { body: string; media: unknown[]; poll?: { options: string[] } | null }) =>
  post.body.length > 0 || post.media.length > 0 || Boolean(post.poll?.options && post.poll.options.length >= POLL_OPTIONS_MIN)
const EMPTY_POST = { message: 'Write something first.', path: ['body'] }

export const createPostSchema = postFields.refine(hasContent, EMPTY_POST)

export type CreatePostInput = z.infer<typeof createPostSchema>

export const updatePostSchema = postFields
  .omit({ media: true, poll: true })
  .extend({ postId: z.string().uuid(), body: z.string().trim().min(1, 'Write something first.').max(POST_BODY_MAX) })

export const votePollSchema = z.object({
  pollId: z.string().uuid(),
  optionId: z.string().uuid(),
})

export type VotePollInput = z.infer<typeof votePollSchema>

export const createCommentSchema = z.object({
  postId: z.string().uuid(),
  parentId: z.string().uuid().optional().nullable(),
  body: z.string().trim().min(1, 'Write a comment first.').max(COMMENT_BODY_MAX),
})

export type CreateCommentInput = z.infer<typeof createCommentSchema>

/** Most posts an admin can pin to the top of one community's feed at once. */
export const MAX_PINNED_POSTS = 3

/** Error for pinning one more post, or null when there's room. */
export function pinLimitError(pinnedCount: number): string | null {
  return pinnedCount >= MAX_PINNED_POSTS
    ? `You can pin up to ${MAX_PINNED_POSTS} posts. Unpin one first.`
    : null
}
