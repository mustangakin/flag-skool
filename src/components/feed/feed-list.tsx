'use client'

import { PostCard, type FeedViewer } from '@/components/feed/post-card'
import { useCommunitySlug } from '@/hooks/use-community-slug'
import { MessagesSquare } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import { Pagination } from '@/components/ui/pagination'
import type { PostView } from '@/types/feed'

type FeedListProps = {
  /** Pinned posts; the server sends them on page 1 only. */
  pinned: PostView[]
  posts: PostView[]
  page: number
  totalPages: number
  categorySlug: string | null
  viewer?: FeedViewer
}

/**
 * One page of the community feed with a numbered pager below. The page lives in
 * the URL (`?page=2`), so every page is server-rendered from props: a
 * router.refresh() after posting (#4) re-renders it with fresh data.
 */
export function FeedList({ pinned, posts, page, totalPages, categorySlug, viewer }: FeedListProps) {
  const slug = useCommunitySlug()

  function hrefFor(target: number): string {
    const params = new URLSearchParams()
    if (categorySlug) params.set('category', categorySlug)
    if (target > 1) params.set('page', String(target))
    const qs = params.toString()
    return `/${slug}/community${qs ? `?${qs}` : ''}`
  }

  if (pinned.length === 0 && posts.length === 0) {
    return (
      <div className="rounded-card border border-dashed border-border-strong">
        <EmptyState
          icon={MessagesSquare}
          title={categorySlug ? 'Nothing in this category yet' : 'Start the first conversation'}
          description="Introduce yourself, ask a question, or share what you're working on this week."
        />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* One surface, posts as rows split by hairlines: a feed, not a stack of cards. */}
      <div className="-mx-4 divide-y divide-border border-y border-border bg-surface sm:mx-0 sm:overflow-hidden sm:rounded-card sm:border-x">
        {pinned.map((post) => (
          <PostCard key={post.id} post={post} slug={slug} viewer={viewer} />
        ))}
        {posts.map((post) => (
          <PostCard key={post.id} post={post} slug={slug} viewer={viewer} />
        ))}
      </div>

      <Pagination page={page} totalPages={totalPages} hrefFor={hrefFor} label="Feed pages" />
    </div>
  )
}
