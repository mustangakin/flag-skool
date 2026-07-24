'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Dropdown, DropdownItem } from '@/components/ui/dropdown'
import { deletePost, togglePin } from '@/actions/posts'
import { useCommunitySlug } from '@/hooks/use-community-slug'

type PostActionsProps = {
  postId: string
  isPinned: boolean
  canPin: boolean
  canDelete: boolean
}

export function PostActions({ postId, isPinned, canPin, canDelete }: PostActionsProps) {
  const [isPending, startTransition] = useTransition()
  const router = useRouter()
  const slug = useCommunitySlug()

  if (!canPin && !canDelete) return null

  function pin() {
    startTransition(async () => {
      await togglePin(postId)
      router.refresh()
    })
  }

  function remove() {
    startTransition(async () => {
      const result = await deletePost(postId)
      if (result.success) router.push(`/${slug}/community`)
    })
  }

  return (
    <Dropdown
      align="right"
      label="Post actions"
      trigger={
        <span className="grid size-8 place-items-center rounded-full text-fg-subtle hover:bg-surface-2 hover:text-fg">
          <svg viewBox="0 0 24 24" fill="currentColor" className="size-5">
            <circle cx="5" cy="12" r="1.6" />
            <circle cx="12" cy="12" r="1.6" />
            <circle cx="19" cy="12" r="1.6" />
          </svg>
        </span>
      }
    >
      {canPin && (
        <DropdownItem onSelect={pin}>{isPinned ? 'Unpin post' : 'Pin post'}</DropdownItem>
      )}
      {canDelete && <DropdownItem onSelect={remove}>Delete post</DropdownItem>}
      {isPending && <span className="sr-only">Working…</span>}
    </Dropdown>
  )
}
