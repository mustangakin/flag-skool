import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { getPost } from '@/actions/posts'
import { getComments } from '@/actions/comments'
import { getViewerProfile, getCommunityBySlug } from '@/lib/community'
import { Avatar } from '@/components/ui/avatar'
import { Card } from '@/components/ui/card'
import { LikeButton } from '@/components/feed/like-button'
import { PostActions } from '@/components/feed/post-actions'
import { CommentForm } from '@/components/feed/comment-form'
import { CommentThread } from '@/components/feed/comment-thread'
import { PostMediaGrid } from '@/components/feed/post-media-grid'
import { PollCard } from '@/components/feed/poll-card'
import { LinkedText } from '@/components/feed/linked-text'
import { TimeAgo } from '@/components/ui/time-ago'

export const metadata: Metadata = { title: 'Post — Flag Skool' }

type PageProps = { params: Promise<{ communitySlug: string; postId: string }> }

export default async function PostDetailPage({ params }: PageProps) {
  const { communitySlug, postId } = await params

  const community = await getCommunityBySlug(communitySlug)
  if (!community) notFound()

  const [post, viewer] = await Promise.all([getPost(postId, community.id), getViewerProfile()])
  if (!post || !viewer) notFound()

  const comments = await getComments(postId, community.id)
  const canDelete = post.author.id === viewer.id || viewer.isAdmin

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={`/${communitySlug}/community`} className="mb-4 inline-flex items-center gap-1 text-sm text-fg-muted hover:text-fg">
        ← Back to community
      </Link>

      <Card className="p-5 sm:p-6">
        <header className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <Avatar src={post.author.avatarUrl} name={post.author.name} size="md" level={post.author.level} />
            <div>
              <p className="text-sm font-semibold text-fg">
                <Link href={`/u/${post.author.handle ?? post.author.id}`} className="hover:underline">
                  {post.author.name}
                </Link>
              </p>
              <p className="text-xs text-fg-subtle">
                <TimeAgo iso={post.createdAt} />
                {post.category && ` · ${post.category.emoji ?? ''} ${post.category.name}`}
              </p>
            </div>
          </div>
          <PostActions postId={post.id} isPinned={post.isPinned} canPin={viewer.isAdmin} canDelete={canDelete} />
        </header>

        {post.title && <h1 className="mt-4 text-xl font-bold text-fg">{post.title}</h1>}
        {post.body && (
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-fg-muted">
            <LinkedText text={post.body} />
          </p>
        )}
        <PostMediaGrid media={post.media} title={post.title ?? `${post.author.name}’s post`} />
        {post.poll && <PollCard poll={post.poll} />}

        <div className="mt-5 flex items-center gap-4 border-t border-border pt-4">
          <LikeButton target={{ postId: post.id }} initialLiked={post.likedByMe} initialCount={post.likeCount} />
          <span className="text-sm text-fg-muted">{post.commentCount.toLocaleString()} comments</span>
        </div>
      </Card>

      <div className="mt-6">
        <CommentForm postId={post.id} author={viewer} />
      </div>

      <div className="mt-6">
        <CommentThread postId={post.id} comments={comments} viewer={viewer} />
      </div>
    </div>
  )
}
