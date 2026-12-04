import { describe, expect, test, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { PostView } from '@/types/feed'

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
      <FeedList pinned={[]} posts={first} page={1} totalPages={1} categorySlug={null} />,
    )
    expect(screen.queryByText('Brand new post')).toBeNull()

    // What router.refresh() does after createPost: same component, new props.
    const refreshed = [post('2', 'Brand new post'), ...first]
    rerender(<FeedList pinned={[]} posts={refreshed} page={1} totalPages={1} categorySlug={null} />)

    expect(screen.getByText('Brand new post')).toBeTruthy()
    expect(screen.getByText('Older post')).toBeTruthy()
  })

  test('hides the pager when everything fits on one page', () => {
    render(<FeedList pinned={[]} posts={[post('1', 'Only post')]} page={1} totalPages={1} categorySlug={null} />)
    expect(screen.queryByRole('navigation', { name: 'Feed pages' })).toBeNull()
  })

  test('links page numbers, keeping the category and dropping page=1', () => {
    render(<FeedList pinned={[]} posts={[post('1', 'A post')]} page={2} totalPages={3} categorySlug="wins" />)
    expect(screen.getByText('2').getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('link', { name: 'Page 1' }).getAttribute('href')).toBe('/flag-skool/community?category=wins')
    expect(screen.getByRole('link', { name: 'Page 3' }).getAttribute('href')).toBe(
      '/flag-skool/community?category=wins&page=3',
    )
  })
})
