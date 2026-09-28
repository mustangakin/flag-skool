import Link from 'next/link'
import type { ProfilePost } from '@/lib/profile-detail'
import { MessageCircle, ThumbsUp } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { TimeAgo } from '@/components/ui/time-ago'

/**
 * Recent posts by this member. Restricted upstream to communities the viewer can
 * see, so it never surfaces a private group's content.
 */
export function ProfileActivity({ posts, isSelf }: { posts: ProfilePost[]; isSelf: boolean }) {
  return (
    <Card className="p-5">
      <h2 className="mb-3 text-title-sm font-semibold text-fg">Recent posts</h2>

      {posts.length === 0 ? (
        <p className="text-sm text-fg-muted">
          {isSelf ? "You haven't posted yet." : 'Nothing posted yet.'}
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {posts.map((post) => (
            <li key={post.id} className="py-3 first:pt-0 last:pb-0">
              <Link
                href={`/${post.communitySlug}/community/post/${post.id}`}
                className="group -mx-2 block rounded-lg px-2 py-1 transition-colors hover:bg-surface-2"
              >
                <div className="flex items-center gap-2 text-caption text-fg-subtle">
                  <span className="truncate font-medium text-fg-muted">{post.communityName}</span>
                  <span aria-hidden>·</span>
                  <TimeAgo iso={post.createdAt} />
                </div>
                {post.title && (
                  <p className="mt-1 font-semibold leading-snug text-fg group-hover:underline">
                    {post.title}
                  </p>
                )}
                <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-fg-muted">
                  {post.excerpt}
                </p>
                <div className="mt-1.5 flex items-center gap-4 text-caption tabular-nums text-fg-subtle">
                  <span className="inline-flex items-center gap-1">
                    <ThumbsUp size={14} aria-hidden />
                    {post.likeCount}
                    <span className="sr-only">{post.likeCount === 1 ? 'like' : 'likes'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle size={14} aria-hidden />
                    {post.commentCount}
                    <span className="sr-only">{post.commentCount === 1 ? 'comment' : 'comments'}</span>
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
