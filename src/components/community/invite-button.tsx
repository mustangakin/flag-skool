'use client'

import { useState } from 'react'
import { useCommunitySlug } from '@/hooks/use-community-slug'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'

/** Opens a modal with a shareable invite link to the community's join page. */
export function InviteButton() {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const slug = useCommunitySlug()

  const link = typeof window !== 'undefined' ? `${window.location.origin}/${slug}` : `/${slug}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        Invite
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Invite members">
        <div className="p-5">
          <h2 className="text-base font-semibold text-fg">Invite people to Flag Skool</h2>
          <p className="mt-1 text-sm text-fg-muted">Share this link — anyone can join from here.</p>
          <div className="mt-4 flex items-center gap-2">
            <input
              readOnly
              value={link}
              className="h-10 flex-1 rounded-lg border border-border bg-surface-2 px-3 text-sm text-fg"
            />
            <Button size="sm" onClick={copy}>
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
