'use client'

import { useState, useTransition } from 'react'
import { getFeed } from '@/actions/posts'
import { PostCard } from '@/components/feed/post-card'
import { useCommunitySlug } from '@/hooks/use-community-slug'
import { Button } from '@/components/ui/button'
import type { FeedCursor, PostView } from '@/types/feed'

type FeedListProps = {
  pinned: PostView[]
  initialPosts: PostView[]
  initialCursor: FeedCursor | null
  categorySlug: string | null
}

export function FeedList({ pinned, initialPosts, initialCursor, categorySlug }: FeedListProps) {
  const [posts, setPosts] = useState<PostView[]>(initialPosts)
  const [cursor, setCursor] = useState<FeedCursor | null>(initialCursor)
  // useState only reads its initial value once, so a router.refresh() after
  // creating a post (#4) would hand us fresh props that never render. Reset to
  // the server's first page whenever it sends a new one.
  const [serverPosts, setServerPosts] = useState(initialPosts)
  if (serverPosts !== initialPosts) {
    setServerPosts(initialPosts)
    setPosts(initialPosts)
    setCursor(initialCursor)
  }
  const [isPending, startTransition] = useTransition()
  const slug = useCommunitySlug()

  function loadMore() {
    startTransition(async () => {
      const page = await getFeed({ categorySlug, cursor })
      setPosts((prev) => [...prev, ...page.posts])
      setCursor(page.nextCursor)
    })
  }

  const isEmpty = pinned.length === 0 && posts.length === 0

  if (isEmpty) {
    return (
      <div className="rounded-card border border-border bg-surface p-12 text-center">
        <p className="text-lg font-semibold text-fg">No posts yet</p>
        <p className="mt-2 text-sm text-fg-subtle">Be the first to start a conversation.</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {pinned.map((post) => (
        <PostCard key={post.id} post={post} slug={slug} />
      ))}
      {posts.map((post) => (
        <PostCard key={post.id} post={post} slug={slug} />
      ))}

      {cursor && (
        <div className="pt-2 text-center">
          <Button variant="secondary" onClick={loadMore} isLoading={isPending}>
            Load more
          </Button>
        </div>
      )}
    </div>
  )
}
