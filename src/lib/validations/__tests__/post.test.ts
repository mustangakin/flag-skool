import { describe, expect, test } from 'vitest'
import { createCommentSchema, createPostSchema } from '../post'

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
