import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { getPost } from '@/actions/posts'
import { getComments } from '@/actions/comments'
import { getCohostConfig, getPostBubbles } from '@/actions/agent'
import { PostBubbles } from '@/components/agent/post-bubbles'
import { AgentThreadProvider } from '@/components/agent/agent-thread-context'
import { getViewerProfile, getCommunityBySlug, getCommunityAdminRole } from '@/lib/community'
import { hasRole } from '@/lib/community-roles'
import { RoleBadge } from '@/components/community/role-badge'
import { Avatar } from '@/components/ui/avatar'
import { ChevronLeft, MessageCircle } from 'lucide-react'
import { LikeButton } from '@/components/feed/like-button'
import { PostActions } from '@/components/feed/post-actions'
import { CommentForm } from '@/components/feed/comment-form'
import { CommentThread } from '@/components/feed/comment-thread'
import { PostMediaGrid } from '@/components/feed/post-media-grid'
import { PollCard } from '@/components/feed/poll-card'
import { LinkedText } from '@/components/feed/linked-text'
import { TimeAgo } from '@/components/ui/time-ago'

export const metadata: Metadata = { title: 'Post' }

type PageProps = { params: Promise<{ communitySlug: string; postId: string }> }

export default async function PostDetailPage({ params }: PageProps) {
  const { communitySlug, postId } = await params

  const community = await getCommunityBySlug(communitySlug)
  if (!community) notFound()

  const [post, viewer] = await Promise.all([getPost(postId, community.id), getViewerProfile()])
  if (!post || !viewer) notFound()

  const [comments, adminRole, bubbles, cohost] = await Promise.all([
    getComments(postId, community.id),
    getCommunityAdminRole(community, viewer.id),
    getPostBubbles(postId, community.id),
    getCohostConfig(community.id),
  ])
  // Moderation rights come from this community's staff roster, not the global profile role.
  const canModerate = hasRole(adminRole, 'moderator')
  const canDelete = post.author.id === viewer.id || canModerate

  return (
    <div className="mx-auto max-w-[720px]">
      <Link
        href={`/${communitySlug}/community`}
        className="-ml-1 mb-4 inline-flex h-9 items-center gap-1 rounded-md pr-2 text-sm text-fg-muted transition-colors hover:text-fg"
      >
        <ChevronLeft size={18} aria-hidden />
        Community
      </Link>

      <article className="rounded-card border border-border bg-surface p-5 sm:p-6">
        <header className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <Avatar src={post.author.avatarUrl} name={post.author.name} size="md" level={post.author.level} />
            <div>
              <p className="flex items-center gap-1 text-sm font-semibold text-fg">
                <Link href={`/u/${post.author.handle ?? post.author.id}`} className="hover:underline">
                  {post.author.name}
                </Link>
                <RoleBadge role={post.author.role} />
              </p>
              <p className="text-caption text-fg-subtle">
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
          <PostActions
            postId={post.id}
            isPinned={post.isPinned}
            canPin={canModerate}
            canDelete={canDelete}
            redirectOnDelete
          />
        </header>

        {post.title && <h1 className="mt-5 text-title-lg text-fg">{post.title}</h1>}
        {post.body && (
          <p className="mt-3 whitespace-pre-line text-base leading-relaxed text-fg">
            <LinkedText text={post.body} />
          </p>
        )}
        <PostMediaGrid media={post.media} title={post.title ?? `${post.author.name}’s post`} />
        {post.poll && <PollCard poll={post.poll} />}
        <PostBubbles bubbles={bubbles} displayName={cohost.displayName} canModerate={canModerate} />

        <div className="mt-5 flex items-center gap-4 border-t border-border pt-4">
          <LikeButton target={{ postId: post.id }} initialLiked={post.likedByMe} initialCount={post.likeCount} />
          <span className="inline-flex items-center gap-1.5 text-sm text-fg-muted">
            <MessageCircle size={18} aria-hidden />
            <span className="tabular-nums">{post.commentCount.toLocaleString()}</span>
            {post.commentCount === 1 ? 'comment' : 'comments'}
          </span>
        </div>
      </article>

      <h2 className="mb-3 mt-8 text-title-sm font-semibold text-fg">Comments</h2>
      <div>
        <CommentForm postId={post.id} author={viewer} cohost={cohost} />
      </div>

      <div className="mt-6">
        <AgentThreadProvider bubbles={bubbles} cohost={cohost} canModerate={canModerate}>
          <CommentThread postId={post.id} comments={comments} viewer={{ ...viewer, canModerate }} />
        </AgentThreadProvider>
      </div>
    </div>
  )
}
