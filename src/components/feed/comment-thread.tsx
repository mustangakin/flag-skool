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

type CommentThreadProps = {
  postId: string
  comments: CommentView[]
  viewer: Viewer
}

function CommentRow({
  comment,
  postId,
  viewer,
  replies,
}: {
  comment: CommentView
  postId: string
  viewer: Viewer
  replies: CommentView[]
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

  const authorName = comment.author.handle ? (
    <Link href={`/u/${comment.author.handle}`} className="hover:underline">
      {comment.author.name}
    </Link>
  ) : (
    comment.author.name
  )

  return (
    <div className="flex gap-3">
      <Avatar src={comment.author.avatarUrl} name={comment.author.name} size="sm" level={comment.author.level} />
      <div className="min-w-0 flex-1">
        <div className="rounded-xl bg-surface-2 px-3 py-2">
          <p className="text-sm font-semibold text-fg">{authorName}</p>
          <p className="whitespace-pre-line text-sm text-fg-muted">{comment.body}</p>
        </div>
        <div className="mt-1 flex items-center gap-4 pl-1 text-xs text-fg-subtle">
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
              <CommentRow key={reply.id} comment={reply} postId={postId} viewer={viewer} replies={[]} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export function CommentThread({ postId, comments, viewer }: CommentThreadProps) {
  const topLevel = comments.filter((c) => !c.parentId)
  const repliesByParent = new Map<string, CommentView[]>()
  for (const c of comments) {
    if (c.parentId) {
      const list = repliesByParent.get(c.parentId) ?? []
      list.push(c)
      repliesByParent.set(c.parentId, list)
    }
  }

  if (comments.length === 0) {
    return <p className="py-6 text-center text-sm text-fg-subtle">No comments yet. Be the first.</p>
  }

  return (
    <div className="space-y-5">
      {topLevel.map((comment) => (
        <CommentRow
          key={comment.id}
          comment={comment}
          postId={postId}
          viewer={viewer}
          replies={repliesByParent.get(comment.id) ?? []}
        />
      ))}
    </div>
  )
}
