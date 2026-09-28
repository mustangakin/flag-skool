'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import type { CommentView } from '@/types/feed'
import { Avatar } from '@/components/ui/avatar'
import { LikeButton } from '@/components/feed/like-button'
import { CommentForm } from '@/components/feed/comment-form'
import { deleteComment } from '@/actions/comments'
import { TimeAgo } from '@/components/ui/time-ago'

type Viewer = { id: string; name: string; avatarUrl: string | null; level: number; isAdmin: boolean }

/** A reply plus the name of whoever it replies to (when deeper than the top comment). */
type Reply = { comment: CommentView; replyingTo: string | null }

type CommentThreadProps = {
  postId: string
  comments: CommentView[]
  viewer: Viewer
}

/** Author name linked to their profile (by handle, falling back to id so it never dead-ends). */
function AuthorLink({ author }: { author: CommentView['author'] }) {
  return (
    <Link href={`/u/${author.handle ?? author.id}`} className="hover:underline">
      {author.name}
    </Link>
  )
}

function CommentRow({
  comment,
  postId,
  viewer,
  replies,
  replyingTo,
}: {
  comment: CommentView
  postId: string
  viewer: Viewer
  replies: Reply[]
  replyingTo: string | null
}) {
  const [replying, setReplying] = useState(false)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()
  const canDelete = comment.author.id === viewer.id || viewer.isAdmin

  function remove() {
    startTransition(async () => {
      await deleteComment(comment.id)
      router.refresh()
    })
  }

  return (
    <div className="flex gap-3">
      <Avatar src={comment.author.avatarUrl} name={comment.author.name} size="sm" level={comment.author.level} />
      <div className="min-w-0 flex-1">
        <div className="rounded-card bg-surface-2 px-3.5 py-2.5">
          <p className="text-sm font-semibold text-fg">
            <AuthorLink author={comment.author} />
          </p>
          {replyingTo && (
            <p className="text-caption text-fg-subtle">
              Replying to <span className="font-medium text-link">@{replyingTo}</span>
            </p>
          )}
          <p className="mt-0.5 whitespace-pre-line text-sm text-fg">{comment.body}</p>
        </div>
        <div className="mt-1 flex items-center gap-4 pl-1 text-caption text-fg-subtle">
          <TimeAgo iso={comment.createdAt} />
          <LikeButton
            target={{ commentId: comment.id }}
            initialLiked={comment.likedByMe}
            initialCount={comment.likeCount}
            size="sm"
          />
          <button type="button" className="font-medium hover:text-fg" onClick={() => setReplying((v) => !v)}>
            Reply
          </button>
          {canDelete && (
            <button
              type="button"
              className="font-medium hover:text-danger disabled:opacity-50"
              onClick={remove}
              disabled={isPending}
            >
              Delete
            </button>
          )}
        </div>

        {replying && (
          <div className="mt-3">
            <CommentForm
              postId={postId}
              parentId={comment.id}
              author={viewer}
              placeholder={`Reply to ${comment.author.name}...`}
              autoFocus
              onDone={() => setReplying(false)}
            />
          </div>
        )}

        {replies.length > 0 && (
          <div className="mt-3 space-y-3 border-l border-border pl-4">
            {replies.map((reply) => (
              <CommentRow
                key={reply.comment.id}
                comment={reply.comment}
                postId={postId}
                viewer={viewer}
                replies={[]}
                replyingTo={reply.replyingTo}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export function CommentThread({ postId, comments, viewer }: CommentThreadProps) {
  if (comments.length === 0) {
    return <p className="py-8 text-center text-sm text-fg-muted">No comments yet. Start the conversation.</p>
  }

  const byId = new Map(comments.map((c) => [c.id, c]))
  const childrenByParent = new Map<string, CommentView[]>()
  for (const c of comments) {
    if (c.parentId) {
      const list = childrenByParent.get(c.parentId) ?? []
      list.push(c)
      childrenByParent.set(c.parentId, list)
    }
  }

  // Flatten the whole reply subtree under a top-level comment into ONE indent
  // level (Skool-style), so replies-to-replies always render. Each reply carries
  // the name of its direct parent when that parent isn't the top-level comment.
  function descendants(rootId: string): Reply[] {
    const out: Reply[] = []
    const walk = (parentId: string) => {
      const children = [...(childrenByParent.get(parentId) ?? [])].sort((a, b) =>
        a.createdAt.localeCompare(b.createdAt),
      )
      for (const child of children) {
        const parentIsRoot = parentId === rootId
        out.push({
          comment: child,
          replyingTo: parentIsRoot ? null : (byId.get(parentId)?.author.name ?? null),
        })
        walk(child.id)
      }
    }
    walk(rootId)
    return out
  }

  const topLevel = comments.filter((c) => !c.parentId)

  return (
    <div className="space-y-5">
      {topLevel.map((comment) => (
        <CommentRow
          key={comment.id}
          comment={comment}
          postId={postId}
          viewer={viewer}
          replies={descendants(comment.id)}
          replyingTo={null}
        />
      ))}
    </div>
  )
}
