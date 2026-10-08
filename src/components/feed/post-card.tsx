import { CohostMark } from '@/components/agent/cohost-mark'
import Link from 'next/link'
import { MessageCircle, Pin } from 'lucide-react'
import type { PostView } from '@/types/feed'
import { Avatar } from '@/components/ui/avatar'
import { LikeButton } from '@/components/feed/like-button'
import { TimeAgo } from '@/components/ui/time-ago'
import { MediaThumb } from '@/components/feed/media-thumb'
import { PollCard } from '@/components/feed/poll-card'
import { PostActions } from '@/components/feed/post-actions'
import { RoleBadge } from '@/components/community/role-badge'

/** Who is looking at the feed: decides which post actions show. */
export type FeedViewer = { id: string; canModerate: boolean }

/** One post row in the feed. Body truncates; clicking opens the detail page. */
export function PostCard({ post, slug, viewer }: { post: PostView; slug: string; viewer?: FeedViewer }) {
  const first = post.media[0]
  const moreMedia = post.media.length - 1
  const postHref = `/${slug}/community/post/${post.id}`
  const canPin = viewer?.canModerate ?? false
  const canDelete = viewer ? post.author.id === viewer.id || viewer.canModerate : false

  return (
    <article className="transition-colors hover:bg-surface-2/40">
      <div className="px-4 py-5 sm:px-5">
        <header className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <Avatar src={post.author.avatarUrl} name={post.author.name} size="md" level={post.author.level} />
            <div className="leading-tight">
              <p className="flex items-center gap-1 text-sm font-semibold text-fg">
                <Link href={`/u/${post.author.handle ?? post.author.id}`} className="hover:underline">
                  {post.author.name}
                </Link>
                <RoleBadge role={post.author.role} />
              </p>
              <p className="mt-1 text-caption text-fg-subtle">
                <TimeAgo iso={post.createdAt} />
                {post.category && (
                  <>
                    {' · '}
                    {post.category.emoji && <span className="mr-1">{post.category.emoji}</span>}
                    {post.category.name}
                  </>
                )}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {post.isPinned && (
              <span className="flex items-center gap-1 text-caption font-semibold text-fg-muted">
                <Pin size={14} aria-hidden className="rotate-45" />
                Pinned
              </span>
            )}
            <PostActions postId={post.id} isPinned={post.isPinned} canPin={canPin} canDelete={canDelete} />
          </div>
        </header>

        <Link href={postHref} className="mt-3 block">
          <div className="flex gap-4">
            <div className="min-w-0 flex-1">
              {post.title && <h3 className="text-title-sm font-semibold text-fg">{post.title}</h3>}
              <p className={`${post.title ? 'mt-1.5' : ''} line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-fg-muted`}>
                {post.body}
              </p>
            </div>
            {first && (
              <div className="relative size-24 shrink-0 overflow-hidden rounded-lg bg-surface-2 sm:size-28">
                <MediaThumb item={first} sizes="112px" />
                {moreMedia > 0 && (
                  <span className="absolute bottom-1 right-1 rounded-md bg-black/70 px-1.5 py-0.5 text-caption font-semibold text-white tabular-nums">
                    +{moreMedia}
                  </span>
                )}
              </div>
            )}
          </div>
        </Link>

        {post.poll && <PollCard poll={post.poll} />}

        <footer className="mt-3 flex items-center gap-5">
          <LikeButton target={{ postId: post.id }} initialLiked={post.likedByMe} initialCount={post.likeCount} />
          <Link
            href={postHref}
            aria-label={`${post.commentCount} comments`}
            className="-mx-2 inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-fg-muted tabular-nums transition-colors hover:text-fg"
          >
            <MessageCircle size={18} aria-hidden />
            <span>{post.commentCount.toLocaleString()}</span>
          </Link>

          {post.cohostAnswered && (
            <Link
              href={postHref}
              className="-mx-1 inline-flex min-h-9 items-center gap-1.5 rounded-md px-1 text-caption font-medium text-fg-muted transition-colors hover:text-fg"
            >
              <CohostMark size="xs" />
              Co-Host answered
            </Link>
          )}

          {post.commentCount > 0 && post.recentCommenters.length > 0 && (
            <div className="ml-auto flex items-center gap-2">
              <div className="flex -space-x-2">
                {post.recentCommenters.slice(0, 4).map((c) => (
                  <span key={c.id} className="rounded-full ring-2 ring-surface">
                    <Avatar src={c.avatarUrl} name={c.name} size="xs" />
                  </span>
                ))}
              </div>
              <span className="hidden text-caption text-fg-subtle sm:inline">
                New comment <TimeAgo iso={post.lastActivityAt} suffix=" ago" />
              </span>
            </div>
          )}
        </footer>
      </div>
    </article>
  )
}
