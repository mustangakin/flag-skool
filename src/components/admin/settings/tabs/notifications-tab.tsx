'use client'

import { useState, useTransition } from 'react'
import { setAdminNotificationPrefs } from '@/actions/admin/community-settings'
import { Button } from '@/components/ui/button'
import { Toggle } from '../settings-ui'
import type { CommunitySettings } from '../types'

/** The admin notification toggles. Keys persist to CommunityAdmin.notif_prefs. */
const NOTIFICATION_OPTIONS: { key: string; title: string; description: string }[] = [
  { key: 'new_member', title: 'New member joins', description: 'When someone joins your community.' },
  { key: 'join_request', title: 'Membership request', description: 'When someone requests to join a private group.' },
  { key: 'new_post', title: 'New post', description: 'When a member publishes a post in the feed.' },
  { key: 'new_comment', title: 'New comment', description: 'When someone comments on a post.' },
  { key: 'new_purchase', title: 'New purchase', description: 'When a member pays to join or buys a course.' },
  { key: 'cancellation', title: 'Cancellation', description: 'When a member cancels their membership.' },
  { key: 'event_rsvp', title: 'Event RSVP', description: 'When a member RSVPs to an event.' },
  { key: 'weekly_digest', title: 'Weekly digest', description: 'A summary of activity every week.' },
]

/** Email digests are opt-in everywhere, so this one starts off. */
const OFF_BY_DEFAULT = new Set(['weekly_digest'])

function initialState(prefs: Record<string, boolean> | null): Record<string, boolean> {
  const state: Record<string, boolean> = {}
  for (const opt of NOTIFICATION_OPTIONS) {
    state[opt.key] = prefs?.[opt.key] ?? !OFF_BY_DEFAULT.has(opt.key)
  }
  return state
}

export function NotificationsTab({ community }: { community: CommunitySettings }) {
  const [state, setState] = useState<Record<string, boolean>>(() => initialState(community.notifPrefs))
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [isPending, startTransition] = useTransition()

  function set(key: string, value: boolean) {
    setState((prev) => ({ ...prev, [key]: value }))
    setSaved(false)
  }

  function save() {
    setError(null)
    setSaved(false)
    startTransition(async () => {
      const res = await setAdminNotificationPrefs(state)
      if (res.success) setSaved(true)
      else setError(res.error)
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-title-md text-fg">Notifications</h2>
        <p className="mt-1 text-sm text-fg-muted">Choose what you get notified about as an admin.</p>
        <p className="mt-1 text-xs text-fg-subtle">
          Your choices are saved now; admin alerts start arriving in a later release. Your personal email
          digest lives in Settings → Notifications.
        </p>
      </div>

      <ul className="space-y-2">
        {NOTIFICATION_OPTIONS.map((opt) => (
          <li
            key={opt.key}
            className="flex items-center justify-between gap-4 rounded-lg border border-border bg-surface-2 px-4 py-3"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-fg">{opt.title}</p>
              <p className="text-xs text-fg-subtle">{opt.description}</p>
            </div>
            <Toggle checked={state[opt.key]} onChange={(v) => set(opt.key, v)} label={opt.title} />
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-end gap-4 border-t border-border pt-4">
        {error && <p className="text-sm text-danger">{error}</p>}
        {saved && <p className="text-sm text-success">Saved.</p>}
        <Button onClick={save} isLoading={isPending}>
          Save changes
        </Button>
      </div>
    </div>
  )
}
