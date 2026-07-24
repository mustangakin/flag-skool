'use client'

import { useState } from 'react'
import { useCommunitySlug } from '@/hooks/use-community-slug'
import { Button } from '@/components/ui/button'
import { LockedRow } from '../settings-ui'

export function InviteTab() {
  // The settings modal only renders client-side (portal), so reading the origin
  // in a lazy initializer is safe — the server never renders this content.
  const [origin] = useState(() => (typeof window !== 'undefined' ? window.location.origin : ''))
  const [copied, setCopied] = useState(false)
  const slug = useCommunitySlug()

  const shareUrl = origin ? `${origin}/${slug}` : `/${slug}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-fg">Invite</h2>
        <p className="mt-1 text-sm text-fg-muted">Grow your community by sharing your invite link.</p>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-medium text-fg-muted">Your invite link</p>
        <div className="flex items-center gap-2">
          <div className="flex h-11 min-w-0 flex-1 items-center overflow-hidden rounded-xl border border-border bg-surface-2 px-4">
            <span className="truncate text-sm text-link">{shareUrl}</span>
          </div>
          <Button onClick={copy}>{copied ? 'Copied!' : 'Copy'}</Button>
        </div>
        <p className="mt-1.5 text-xs text-fg-subtle">
          Anyone with this link lands on your community&apos;s About page and can join.
        </p>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">More ways to invite</p>
        <LockedRow
          icon="✉️"
          title="Invite by email"
          description="Send invitations straight to inboxes."
          badge="Soon"
        />
        <LockedRow icon="📄" title="Import CSV" description="Bulk-invite a list of contacts." badge="Soon" />
        <LockedRow icon="⚡" title="Zapier" description="Automate invites from your other tools." />
      </div>
    </div>
  )
}
