'use client'

import { useState } from 'react'
import { useCommunitySlug } from '@/hooks/use-community-slug'
import { Link2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { fieldControlClasses } from '@/components/ui/field'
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
        <Link2 size={16} aria-hidden />
        Invite
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Invite members">
        <div className="p-5">
          <h2 className="text-title-sm font-semibold text-fg">Invite people to this community</h2>
          <p className="mt-1 text-sm text-fg-muted">Anyone with this link can join from the community page.</p>
          <div className="mt-4 flex items-center gap-2">
            <input
              readOnly
              value={link}
              aria-label="Invite link"
              onFocus={(e) => e.currentTarget.select()}
              className={`${fieldControlClasses} h-10 flex-1 bg-surface-2 px-3 text-sm`}
            />
            <Button size="md" variant="secondary" onClick={copy}>
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
