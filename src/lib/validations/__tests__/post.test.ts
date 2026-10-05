import { describe, expect, it, test } from 'vitest'
import { createCommentSchema, createPostSchema, MAX_PINNED_POSTS, pinLimitError } from '../post'

const UUID = '550e8400-e29b-41d4-a716-446655440000'

describe('createPostSchema', () => {
  test('accepts a body-only post and drops empty title', () => {
    const result = createPostSchema.safeParse({ body: 'Hello world', title: '' })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.body).toBe('Hello world')
      expect(result.data.title).toBeUndefined()
    }
  })

  test('rejects an empty/whitespace body', () => {
    expect(createPostSchema.safeParse({ body: '   ' }).success).toBe(false)
    expect(createPostSchema.safeParse({ body: '' }).success).toBe(false)
  })

  test('accepts an optional category uuid but rejects a non-uuid', () => {
    expect(createPostSchema.safeParse({ body: 'x', categoryId: UUID }).success).toBe(true)
    expect(createPostSchema.safeParse({ body: 'x', categoryId: 'nope' }).success).toBe(false)
  })
})

describe('createCommentSchema', () => {
  test('requires a post id and non-empty body', () => {
    expect(createCommentSchema.safeParse({ postId: UUID, body: 'nice' }).success).toBe(true)
    expect(createCommentSchema.safeParse({ postId: UUID, body: '' }).success).toBe(false)
    expect(createCommentSchema.safeParse({ postId: 'x', body: 'hi' }).success).toBe(false)
  })

  test('allows an optional parent id for replies', () => {
    const result = createCommentSchema.safeParse({ postId: UUID, parentId: UUID, body: 'reply' })
    expect(result.success).toBe(true)
  })
})

describe('createPostSchema with attachments', () => {
  const image = { kind: 'image', url: 'https://abc.supabase.co/x.webp' }

  test('accepts an attachment with no words', () => {
    const result = createPostSchema.safeParse({ body: '', media: [image] })
    expect(result.success).toBe(true)
  })

  test('still rejects a post with neither words nor attachments', () => {
    expect(createPostSchema.safeParse({ body: '  ', media: [] }).success).toBe(false)
  })

  test('defaults to no attachments', () => {
    const result = createPostSchema.safeParse({ body: 'hi' })
    expect(result.success && result.data.media).toEqual([])
  })
})

describe('createPostSchema with polls', () => {
  test('accepts a post with a valid poll and no body', () => {
    const result = createPostSchema.safeParse({
      body: '',
      title: 'What is your stack?',
      poll: { options: ['Next.js', 'Remix'] },
    })
    expect(result.success).toBe(true)
  })

  test('rejects a poll with fewer than 2 options', () => {
    const result = createPostSchema.safeParse({
      body: 'Poll question',
      poll: { options: ['Only one'] },
    })
    expect(result.success).toBe(false)
  })

  test('rejects a poll with more than 10 options', () => {
    const options = Array.from({ length: 11 }, (_, i) => `Option ${i + 1}`)
    const result = createPostSchema.safeParse({
      body: 'Poll question',
      poll: { options },
    })
    expect(result.success).toBe(false)
  })

  test('rejects a poll with an empty option', () => {
    const result = createPostSchema.safeParse({
      body: 'Poll question',
      poll: { options: ['Option 1', '   '] },
    })
    expect(result.success).toBe(false)
  })
})

describe('pinLimitError', () => {
  it('allows pinning while under the cap', () => {
    expect(pinLimitError(0)).toBeNull()
    expect(pinLimitError(MAX_PINNED_POSTS - 1)).toBeNull()
  })

  it('blocks pinning at the cap', () => {
    expect(pinLimitError(MAX_PINNED_POSTS)).toMatch(/up to 3 posts/)
    expect(pinLimitError(MAX_PINNED_POSTS + 2)).not.toBeNull()
  })
})
