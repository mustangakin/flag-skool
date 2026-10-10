'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { getFeed } from '@/actions/posts'
import { PostCard, type FeedViewer } from '@/components/feed/post-card'
import { BackToTopButton } from '@/components/feed/back-to-top-button'
import { useCommunitySlug } from '@/hooks/use-community-slug'
import { MessagesSquare } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import type { FeedCursor, PostView } from '@/types/feed'

type FeedListProps = {
  pinned: PostView[]
  initialPosts: PostView[]
  initialCursor: FeedCursor | null
  categorySlug: string | null
  viewer?: FeedViewer
}

export function FeedList({ pinned, initialPosts, initialCursor, categorySlug, viewer }: FeedListProps) {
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

  // Keep the latest cursor/pending state reachable from the observer's
  // callback without recreating the observer on every render.
  const cursorRef = useRef(cursor)
  const isPendingRef = useRef(isPending)
  useEffect(() => {
    cursorRef.current = cursor
    isPendingRef.current = isPending
  })
  const sentinelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = sentinelRef.current
    if (!el) return
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && cursorRef.current && !isPendingRef.current) loadMore()
    })
    observer.observe(el)
    return () => observer.disconnect()
    // Re-subscribes only when the sentinel (un)mounts (cursor going null<->non-null);
    // the callback itself reads live cursor/pending values via refs, not this closure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(cursor)])

  const isEmpty = pinned.length === 0 && posts.length === 0

  if (isEmpty) {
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

      {cursor && (
        <div className="text-center">
          <div ref={sentinelRef} aria-hidden className="h-px" />
          <Button variant="secondary" onClick={loadMore} isLoading={isPending}>
            Load more
          </Button>
        </div>
      )}

      <BackToTopButton />
    </div>
  )
}
