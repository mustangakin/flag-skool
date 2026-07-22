'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateAccount } from '@/actions/profiles'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'

const TIMEZONES = [
  'Africa/Lagos', 'Africa/Accra', 'Africa/Nairobi', 'Africa/Johannesburg', 'Africa/Cairo',
  'Europe/London', 'Europe/Paris', 'America/New_York', 'America/Chicago', 'America/Los_Angeles',
  'Asia/Dubai', 'Asia/Kolkata', 'Asia/Singapore', 'UTC',
]

export function AccountForm({ timezone, onlineVisible }: { timezone: string; onlineVisible: boolean }) {
  const [tz, setTz] = useState(timezone)
  const [visible, setVisible] = useState(onlineVisible)
  const [saved, setSaved] = useState(false)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const options = TIMEZONES.includes(tz) ? TIMEZONES : [tz, ...TIMEZONES]

  function submit() {
    setSaved(false)
    startTransition(async () => {
      const result = await updateAccount({ timezone: tz, onlineVisible: visible })
      if (result.success) {
        setSaved(true)
        router.refresh()
      }
    })
  }

  return (
    <div className="space-y-5">
      <Select
        label="Timezone"
        value={tz}
        onChange={(e) => {
          setTz(e.target.value)
          setSaved(false)
        }}
        options={options.map((z) => ({ value: z, label: z.replace('_', ' ') }))}
      />

      <label className="flex items-center justify-between rounded-card border border-border p-4">
        <span>
          <span className="block text-sm font-medium text-fg">Show when I&apos;m online</span>
          <span className="block text-xs text-fg-subtle">Others can see your online status.</span>
        </span>
        <input
          type="checkbox"
          checked={visible}
          onChange={(e) => {
            setVisible(e.target.checked)
            setSaved(false)
          }}
          className="size-5 accent-[var(--app-accent)]"
        />
      </label>

      {saved && <p className="text-sm text-success">Saved.</p>}
      <Button onClick={submit} isLoading={isPending}>Save changes</Button>
    </div>
  )
}
