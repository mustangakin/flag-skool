import { describe, expect, test } from 'vitest'
import { notificationHref, notificationText } from '@/lib/notification-text'

describe('notificationText', () => {
  test('tells a post like from a comment like', () => {
    expect(notificationText('like')).toBe('liked your post')
    expect(notificationText('like', { onComment: true })).toBe('liked your comment')
  })

  test('covers comments, replies and mentions', () => {
    expect(notificationText('comment')).toBe('commented on your post')
    expect(notificationText('reply')).toBe('replied to your comment')
    expect(notificationText('mention')).toBe('mentioned you')
  })

  test('covers Co-Host notifications', () => {
    expect(notificationText('agent_answer')).toBe('answered your question')
    expect(notificationText('agent_escalation')).toBe('flagged a question for the team')
  })

  test('falls back for unknown kinds', () => {
    expect(notificationText('something-new')).toBe('interacted with you')
  })
})

describe('notificationHref', () => {
  test('links to the post in the community the notification came from', () => {
    expect(notificationHref({ communitySlug: 'other-group', postId: 'p1' })).toBe('/other-group/community/post/p1')
  })

  test('returns null when the post or community is unknown', () => {
    expect(notificationHref({ communitySlug: null, postId: 'p1' })).toBeNull()
    expect(notificationHref({ communitySlug: 'flag-skool', postId: null })).toBeNull()
  })
})
