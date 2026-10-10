import { afterEach, describe, expect, test, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import type { PostView } from '@/types/feed'
import { getFeed } from '@/actions/posts'

vi.mock('@/actions/posts', () => ({ getFeed: vi.fn() }))
vi.mock('@/hooks/use-community-slug', () => ({ useCommunitySlug: () => 'flag-skool' }))
vi.mock('@/components/feed/post-card', () => ({
  PostCard: ({ post }: { post: PostView }) => <p>{post.body}</p>,
}))
vi.mock('@/components/feed/back-to-top-button', () => ({ BackToTopButton: () => null }))

import { FeedList } from '../feed-list'

function post(id: string, body: string): PostView {
  return { id, body } as PostView
}

/** jsdom has no IntersectionObserver; stub one and expose the registered callback. */
class MockIntersectionObserver {
  static last: MockIntersectionObserver | null = null
  callback: IntersectionObserverCallback
  observe = vi.fn()
  unobserve = vi.fn()
  disconnect = vi.fn()
  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback
    MockIntersectionObserver.last = this
  }
}

describe('FeedList', () => {
  test('shows a post created after mount once the server sends fresh props (#4)', () => {
    const first = [post('1', 'Older post')]
    const { rerender } = render(
      <FeedList pinned={[]} initialPosts={first} initialCursor={null} categorySlug={null} />,
    )
    expect(screen.queryByText('Brand new post')).toBeNull()

    // What router.refresh() does after createPost: same component, new props.
    const refreshed = [post('2', 'Brand new post'), ...first]
    rerender(<FeedList pinned={[]} initialPosts={refreshed} initialCursor={null} categorySlug={null} />)

    expect(screen.getByText('Brand new post')).toBeTruthy()
    expect(screen.getByText('Older post')).toBeTruthy()
  })

  describe('infinite scroll', () => {
    const originalIO = global.IntersectionObserver

    afterEach(() => {
      global.IntersectionObserver = originalIO
      MockIntersectionObserver.last = null
      vi.mocked(getFeed).mockReset()
    })

    test('loads the next page when the sentinel scrolls into view', async () => {
      global.IntersectionObserver = MockIntersectionObserver as unknown as typeof IntersectionObserver
      vi.mocked(getFeed).mockResolvedValue({
        posts: [post('2', 'Second page post')],
        pinned: [],
        nextCursor: null,
      })

      render(
        <FeedList
          pinned={[]}
          initialPosts={[post('1', 'First page post')]}
          initialCursor={{ lastActivityAt: '2026-01-01T00:00:00.000Z', id: '1' }}
          categorySlug={null}
        />,
      )

      const observer = MockIntersectionObserver.last
      expect(observer).not.toBeNull()
      expect(observer?.observe).toHaveBeenCalled()

      observer?.callback([{ isIntersecting: true } as IntersectionObserverEntry], observer as unknown as IntersectionObserver)

      await waitFor(() => expect(screen.getByText('Second page post')).toBeTruthy())
      expect(getFeed).toHaveBeenCalledTimes(1)
    })

    test('does not observe anything when there is no next page', () => {
      global.IntersectionObserver = MockIntersectionObserver as unknown as typeof IntersectionObserver

      render(
        <FeedList pinned={[]} initialPosts={[post('1', 'Only post')]} initialCursor={null} categorySlug={null} />,
      )

      expect(MockIntersectionObserver.last).toBeNull()
    })
  })
})
