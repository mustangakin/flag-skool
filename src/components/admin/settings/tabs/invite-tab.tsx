'use client'

import { useState } from 'react'
import { useCommunitySlug } from '@/hooks/use-community-slug'
import { Button } from '@/components/ui/button'
import { FileText, Mail, Zap } from 'lucide-react'
import { fieldLabelClasses } from '@/components/ui/field'
import { LockedRow, SettingGroup } from '../settings-ui'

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
        <h2 className="text-title-md text-fg">Invite</h2>
        <p className="mt-1 text-sm text-fg-muted">Grow your community by sharing your invite link.</p>
      </div>

      <div>
        <p className={`${fieldLabelClasses} mb-1.5`}>Your invite link</p>
        <div className="flex items-center gap-2">
          <div className="flex h-11 min-w-0 flex-1 items-center overflow-hidden rounded-lg border border-border bg-surface-2 px-3">
            <span className="truncate text-sm text-fg">{shareUrl}</span>
          </div>
          <Button variant="secondary" onClick={copy}>{copied ? 'Copied' : 'Copy link'}</Button>
        </div>
        <p className="mt-1.5 text-sm text-fg-subtle">
          Anyone with this link lands on your community&apos;s About page and can join.
        </p>
      </div>

      <SettingGroup label="More ways to invite">
        <LockedRow icon={Mail} title="Invite by email" description="Send invitations straight to inboxes." badge="Soon" />
        <LockedRow icon={FileText} title="Import CSV" description="Bulk-invite a list of contacts." badge="Soon" />
        <LockedRow icon={Zap} title="Zapier" description="Automate invites from your other tools." />
      </SettingGroup>
    </div>
  )
}
