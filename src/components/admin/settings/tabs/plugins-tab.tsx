'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateCommunitySettings } from '@/actions/admin/community-settings'
import { levelName } from '@/lib/gamification'
import { Button } from '@/components/ui/button'
import { LockedRow } from '../settings-ui'
import type { CommunitySettings } from '../types'

const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9]

function LevelSelect({
  value,
  onChange,
}: {
  value: number
  onChange: (n: number) => void
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="h-9 rounded-lg border border-border bg-surface px-2 text-sm font-semibold text-fg focus:border-accent focus:outline-none"
    >
      {LEVELS.map((l) => (
        <option key={l} value={l}>
          Level {l} — {levelName(l)}
        </option>
      ))}
    </select>
  )
}

export function PluginsTab({ community }: { community: CommunitySettings }) {
  const [chatLevel, setChatLevel] = useState(community.chatUnlockLevel)
  const [postLevel, setPostLevel] = useState(community.postMinLevel)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function save() {
    setError(null)
    setSaved(false)
    startTransition(async () => {
      const res = await updateCommunitySettings({
        chatUnlockLevel: chatLevel,
        postMinLevel: postLevel,
      })
      if (res.success) {
        setSaved(true)
        router.refresh()
      } else {
        setError(res.error)
      }
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-fg">Plugins</h2>
        <p className="mt-1 text-sm text-fg-muted">Gamification gates and add-ons for your community.</p>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-surface-2 px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-fg">💬 Unlock chat at level</p>
            <p className="text-xs text-fg-subtle">Members can send direct messages once they reach this level.</p>
          </div>
          <LevelSelect value={chatLevel} onChange={setChatLevel} />
        </div>

        <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-surface-2 px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-fg">📝 Unlock posting at level</p>
            <p className="text-xs text-fg-subtle">Members can post in the feed once they reach this level.</p>
          </div>
          <LevelSelect value={postLevel} onChange={setPostLevel} />
        </div>
      </div>

      <div className="flex items-center justify-between border-y border-border py-4">
        {error && <p className="text-sm text-danger">{error}</p>}
        {saved && <p className="text-sm text-success">Saved.</p>}
        <span className="flex-1" />
        <Button onClick={save} isLoading={isPending}>
          Save changes
        </Button>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">More plugins</p>
        <LockedRow icon="❓" title="Membership questions" description="Ask questions when members request to join." />
        <LockedRow icon="✉️" title="Auto-DM" description="Send an automatic welcome message to new members." />
        <LockedRow icon="🎬" title="Onboarding video" description="Show a video the first time a member arrives." />
        <LockedRow icon="📊" title="Meta pixel" description="Track conversions with a Meta pixel." />
        <LockedRow icon="🎥" title="Cancellation video" description="Show a video when a member tries to cancel." />
      </div>
    </div>
  )
}
