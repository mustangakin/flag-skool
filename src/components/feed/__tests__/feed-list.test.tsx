import { describe, expect, test, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { PostView } from '@/types/feed'

vi.mock('@/actions/posts', () => ({ getFeed: vi.fn() }))
vi.mock('@/hooks/use-community-slug', () => ({ useCommunitySlug: () => 'flag-skool' }))
vi.mock('@/components/feed/post-card', () => ({
  PostCard: ({ post }: { post: PostView }) => <p>{post.body}</p>,
}))

import { FeedList } from '../feed-list'

function post(id: string, body: string): PostView {
  return { id, body } as PostView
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
})
