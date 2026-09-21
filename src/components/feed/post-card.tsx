import Link from 'next/link'
import Image from 'next/image'
import type { PostView } from '@/types/feed'
import { Avatar } from '@/components/ui/avatar'
import { LikeButton } from '@/components/feed/like-button'
import { TimeAgo } from '@/components/ui/time-ago'
import { isGif, mediaSrc } from '@/lib/post-media'
import { PlayBadge, VideoPoster } from '@/components/video/embedded-video'

function CommentIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="size-[1.15em]">
      <path d="M21 11.5a8.38 8.38 0 0 1-8.5 8.5 8.5 8.5 0 0 1-3.9-.9L3 21l1.9-5.6A8.5 8.5 0 1 1 21 11.5Z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** A single feed post card. Body truncates; clicking opens the detail page. */
export function PostCard({ post, slug }: { post: PostView; slug: string }) {
  const first = post.media[0]
  const moreMedia = post.media.length - 1
  const postHref = `/${slug}/community/post/${post.id}`

  return (
    <article
      className={`rounded-card bg-surface shadow-card transition-shadow hover:shadow-pop ${
        post.isPinned ? 'border-2 border-pin/70' : 'border border-border'
      }`}
    >
      <div className="p-4 sm:p-5">
        <header className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <Avatar src={post.author.avatarUrl} name={post.author.name} size="md" level={post.author.level} />
            <div className="leading-tight">
              <p className="flex items-center gap-1 text-sm font-semibold text-fg">
                <Link href={`/u/${post.author.handle ?? post.author.id}`} className="hover:underline">
                  {post.author.name}
                </Link>
                {post.author.isAdmin && <span aria-label="Admin" className="text-accent">★</span>}
              </p>
              <p className="mt-0.5 text-xs text-fg-subtle">
                <TimeAgo iso={post.createdAt} />
                {post.category && (
                  <>
                    {' · '}
                    {post.category.emoji ? `${post.category.emoji} ` : ''}
                    {post.category.name}
                  </>
                )}
              </p>
            </div>
          </div>
          {post.isPinned && (
            <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-pin">
              <span aria-hidden>📌</span> Pinned
            </span>
          )}
        </header>

        <Link href={postHref} className="mt-3 block">
          <div className="flex gap-4">
            <div className="min-w-0 flex-1">
              {post.title && <h3 className="text-[1.05rem] font-bold leading-snug text-fg">{post.title}</h3>}
              <p className={`${post.title ? 'mt-1' : ''} line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-fg-muted`}>
                {post.body}
              </p>
            </div>
            {first && (
              <div className="relative size-24 shrink-0 overflow-hidden rounded-lg bg-surface-2 sm:size-28">
                {first.kind === 'video' ? (
                  <>
                    <VideoPoster video={first} sizes="112px" />
                    <span className="absolute inset-0 grid place-items-center">
                      <PlayBadge size="sm" />
                    </span>
                  </>
                ) : (
                  <Image src={mediaSrc(first)} alt="" fill className="object-cover" sizes="112px" unoptimized={isGif(mediaSrc(first))} />
                )}
                {moreMedia > 0 && (
                  <span className="absolute bottom-1 right-1 rounded-md bg-black/70 px-1.5 py-0.5 text-xs font-semibold text-white">
                    +{moreMedia}
                  </span>
                )}
              </div>
            )}
          </div>
        </Link>

        <footer className="mt-4 flex items-center gap-5">
          <LikeButton target={{ postId: post.id }} initialLiked={post.likedByMe} initialCount={post.likeCount} />
          <Link
            href={postHref}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-fg-muted transition-colors hover:text-fg"
          >
            <CommentIcon />
            <span>{post.commentCount.toLocaleString()}</span>
          </Link>

          {post.commentCount > 0 && post.recentCommenters.length > 0 && (
            <div className="ml-auto flex items-center gap-2">
              <div className="flex -space-x-2">
                {post.recentCommenters.slice(0, 4).map((c) => (
                  <span key={c.id} className="rounded-full ring-2 ring-surface">
                    <Avatar src={c.avatarUrl} name={c.name} size="xs" />
                  </span>
                ))}
              </div>
              <span className="hidden text-xs font-medium text-link sm:inline">
                New comment <TimeAgo iso={post.lastActivityAt} suffix=" ago" />
              </span>
            </div>
          )}
        </footer>
      </div>
    </article>
  )
}
