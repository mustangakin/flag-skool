import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { Principal } from '@/server/principal'

const db = vi.hoisted(() => ({
  postFindUnique: vi.fn(),
  commentFindUnique: vi.fn(),
  commentCreate: vi.fn(),
  postUpdate: vi.fn(),
  notificationCreate: vi.fn(),
  notificationCreateMany: vi.fn(),
  membershipFindMany: vi.fn(),
}))
const events = vi.hoisted(() => ({ emit: vi.fn() }))

vi.mock('@/lib/prisma', () => {
  const tx = {
    comment: { create: db.commentCreate },
    post: { update: db.postUpdate },
    notification: { create: db.notificationCreate, createMany: db.notificationCreateMany },
    membership: { findMany: db.membershipFindMany },
  }
  return {
    prisma: {
      post: { findUnique: db.postFindUnique },
      comment: { findUnique: db.commentFindUnique },
      $transaction: (fn: (t: typeof tx) => unknown) => fn(tx),
    },
  }
})
vi.mock('@/server/services/content-events', () => ({ emitContentCreated: events.emit }))

import { createComment } from '@/server/services/comments'

const POST_ID = '11111111-1111-4111-8111-111111111111'
const community = { id: 'comm-1', post_min_level: 1 } as Principal['community']

function principal(over: Partial<Principal> = {}): Principal {
  return {
    userId: 'actor',
    community,
    role: null,
    isMember: true,
    isAdmin: false,
    canModerate: false,
    surface: 'web',
    ...over,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  db.postFindUnique.mockResolvedValue({ id: POST_ID, author_id: 'author', community_id: 'comm-1' })
  db.commentCreate.mockResolvedValue({ id: 'c1' })
  db.membershipFindMany.mockResolvedValue([{ user_id: 'author' }, { user_id: 'ada' }])
})

describe('createComment service', () => {
  test('notifies the post author once and mentioned members, never the actor', async () => {
    const res = await createComment(principal(), { postId: POST_ID, body: 'thanks @author and @ada' })

    expect(res).toEqual({ ok: true, commentId: 'c1' })
    expect(db.notificationCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ user_id: 'author', kind: 'comment', community_id: 'comm-1' }),
    })
    expect(db.notificationCreateMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ user_id: 'ada', kind: 'mention', comment_id: 'c1', post_id: POST_ID })],
    })
  })

  test('notifies the reply author and post author with distinct kinds', async () => {
    db.commentFindUnique.mockResolvedValue({ post_id: POST_ID, author_id: 'parent-author' })
    await createComment(principal(), { postId: POST_ID, parentId: POST_ID, body: 'a reply' })
    expect(db.notificationCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ user_id: 'parent-author', kind: 'reply' }),
    })
    expect(db.notificationCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ user_id: 'author', kind: 'comment' }),
    })
    expect(db.notificationCreate).toHaveBeenCalledTimes(2)
  })

  test('deduplicates a reply notification when the parent author also owns the post', async () => {
    db.commentFindUnique.mockResolvedValue({ post_id: POST_ID, author_id: 'author' })
    await createComment(principal(), { postId: POST_ID, parentId: POST_ID, body: 'a reply' })
    expect(db.notificationCreate).toHaveBeenCalledTimes(1)
    expect(db.notificationCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ user_id: 'author', kind: 'reply' }),
    })
  })

  test('fires the content event with the visibility option', async () => {
    await createComment(principal(), { postId: POST_ID, body: '@cohost help' }, { cohostVisibility: 'public' })
    expect(events.emit).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'comment', commentId: 'c1', options: { cohostVisibility: 'public' } }),
    )
  })

  test('does not look up members when nobody is mentioned', async () => {
    await createComment(principal(), { postId: POST_ID, body: 'plain comment' })
    expect(db.membershipFindMany).not.toHaveBeenCalled()
  })

  test('rejects non-members and posts from another community', async () => {
    expect(await createComment(principal({ isMember: false }), { postId: POST_ID, body: 'hi' })).toEqual({
      ok: false,
      error: 'You must be a member to do that.',
    })
    db.postFindUnique.mockResolvedValue({ id: POST_ID, author_id: 'author', community_id: 'other' })
    expect(await createComment(principal(), { postId: POST_ID, body: 'hi' })).toEqual({
      ok: false,
      error: 'Post not found.',
    })
  })
})
