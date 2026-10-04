'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Dropdown, DropdownItem } from '@/components/ui/dropdown'
import { ConfirmDialog, NoticeDialog } from '@/components/ui/confirm-dialog'
import { deletePost, togglePin } from '@/actions/posts'
import { useCommunitySlug } from '@/hooks/use-community-slug'
import { Ellipsis, Pin, PinOff, Trash2 } from 'lucide-react'

type PostActionsProps = {
  postId: string
  isPinned: boolean
  canPin: boolean
  canDelete: boolean
  /** On the post page, go back to the feed after deleting; in the feed, just refresh. */
  redirectOnDelete?: boolean
}

export function PostActions({ postId, isPinned, canPin, canDelete, redirectOnDelete = false }: PostActionsProps) {
  const [isPending, startTransition] = useTransition()
  const [isConfirming, setIsConfirming] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const router = useRouter()
  const slug = useCommunitySlug()

  if (!canPin && !canDelete) return null

  function pin() {
    startTransition(async () => {
      const result = await togglePin(postId)
      if (!result.success) {
        setNotice(result.error ?? 'Could not update the pin. Try again.')
        return
      }
      router.refresh()
    })
  }

  function remove() {
    setDeleteError(null)
    startTransition(async () => {
      const result = await deletePost(postId)
      if (!result.success) {
        setDeleteError(result.error ?? 'Could not delete the post. Try again.')
        return
      }
      setIsConfirming(false)
      if (redirectOnDelete) router.push(`/${slug}/community`)
      else router.refresh()
    })
  }

  return (
    <>
      <Dropdown
        align="right"
        label="Post actions"
        trigger={
          <span className="grid size-8 place-items-center rounded-full text-fg-subtle hover:bg-surface-2 hover:text-fg">
            <Ellipsis size={20} aria-hidden />
          </span>
        }
      >
        {canPin && (
          <DropdownItem onSelect={pin}>
            {isPinned ? <PinOff size={16} aria-hidden /> : <Pin size={16} aria-hidden />}
            {isPinned ? 'Unpin from feed' : 'Pin to feed'}
          </DropdownItem>
        )}
        {canDelete && (
          <DropdownItem danger onSelect={() => setIsConfirming(true)}>
            <Trash2 size={16} aria-hidden />
            Delete post
          </DropdownItem>
        )}
      </Dropdown>

      <ConfirmDialog
        open={isConfirming}
        onClose={() => {
          setIsConfirming(false)
          setDeleteError(null)
        }}
        onConfirm={remove}
        title="Delete this post?"
        description="The post, its comments and its likes are removed for everyone. This can’t be undone."
        confirmLabel="Delete post"
        isPending={isPending}
        error={deleteError}
      />
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
    </>
  )
}
