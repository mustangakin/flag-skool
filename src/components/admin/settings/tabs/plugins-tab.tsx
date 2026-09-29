'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateCommunitySettings } from '@/actions/admin/community-settings'
import { levelName } from '@/lib/gamification'
import { Button } from '@/components/ui/button'
import { CircleHelp, Clapperboard, ChartColumn, Mail, MessageCircle, PenLine, Video } from 'lucide-react'
import { LockedRow, SettingGroup, SettingRow } from '../settings-ui'
import type { CommunitySettings } from '../types'
import { fieldControlClasses } from '@/components/ui/field'

const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9]

function LevelSelect({
  value,
  onChange,
  label,
}: {
  value: number
  onChange: (n: number) => void
  label: string
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className={`${fieldControlClasses} h-9 w-auto shrink-0 px-2 md:text-sm`}
    >
      {LEVELS.map((l) => (
        <option key={l} value={l}>
          Level {l} · {levelName(l)}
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
        <h2 className="text-title-md text-fg">Plugins</h2>
        <p className="mt-1 text-sm text-fg-muted">Gamification gates and add-ons for your community.</p>
      </div>

      <SettingGroup>
        <SettingRow
          icon={MessageCircle}
          title="Unlock chat at level"
          description="Members can send direct messages once they reach this level."
        >
          <LevelSelect value={chatLevel} onChange={setChatLevel} label="Chat unlock level" />
        </SettingRow>
        <SettingRow
          icon={PenLine}
          title="Unlock posting at level"
          description="Members can post in the feed once they reach this level."
        >
          <LevelSelect value={postLevel} onChange={setPostLevel} label="Posting unlock level" />
        </SettingRow>
      </SettingGroup>

      <div className="flex items-center justify-between border-y border-border py-4">
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {saved && <p role="status" className="text-sm text-success">Saved.</p>}
        <span className="flex-1" />
        <Button onClick={save} isLoading={isPending}>
          Save changes
        </Button>
      </div>

      <SettingGroup label="More plugins">
        <LockedRow icon={CircleHelp} title="Membership questions" description="Ask questions when members request to join." />
        <LockedRow icon={Mail} title="Auto-DM" description="Send an automatic welcome message to new members." />
        <LockedRow icon={Clapperboard} title="Onboarding video" description="Show a video the first time a member arrives." />
        <LockedRow icon={ChartColumn} title="Meta pixel" description="Track conversions with a Meta pixel." />
        <LockedRow icon={Video} title="Cancellation video" description="Show a video when a member tries to cancel." />
      </SettingGroup>
    </div>
  )
}
