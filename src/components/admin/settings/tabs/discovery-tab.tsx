'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateCommunitySettings } from '@/actions/admin/community-settings'
import { Button } from '@/components/ui/button'
import { Tag, Toggle } from '../settings-ui'
import type { CommunitySettings } from '../types'
import { fieldControlClasses, fieldLabelClasses } from '@/components/ui/field'
import { Circle, CircleCheck } from 'lucide-react'
import { discoveryChecklist } from '@/lib/discovery-checklist'

const DISCOVERY_CATEGORIES = [
  'Business',
  'Money',
  'Personal development',
  'Health & fitness',
  'Tech',
  'Career',
  'Content creation',
  'Education',
  'Relationships',
  'Spirituality',
  'Hobbies',
]

export function DiscoveryTab({ community }: { community: CommunitySettings }) {
  const [listed, setListed] = useState(community.discoveryListed)
  const [category, setCategory] = useState(community.discoveryCategory ?? '')
  const [keywords, setKeywords] = useState(community.keywords ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  // Everything an admin must complete before the community can be listed. The
  // server enforces the same checklist; this mirrors it with unsaved edits.
  const checklist = discoveryChecklist({
    iconPath: community.iconPath,
    coverImagePath: community.coverImagePath,
    description: community.description,
    discoveryCategory: category || null,
    keywords,
  })
  const qualified = checklist.every((c) => c.done)
  // Can't switch listing on until qualified; switching it off is always allowed.
  const toggleLocked = !qualified && !listed

  function save() {
    setError(null)
    setSaved(false)
    startTransition(async () => {
      const res = await updateCommunitySettings({
        discoveryListed: listed,
        discoveryCategory: category || null,
        keywords: keywords.trim() || null,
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
        <div className="flex items-center gap-2">
          <h2 className="text-title-md text-fg">Discovery</h2>
          {!listed && (
            <Tag>Unlisted</Tag>
          )}
        </div>
        <p className="mt-1 text-sm text-fg-muted">
          Get found by new members when the platform-wide Discover page launches.
        </p>
      </div>

      <div className="flex items-center justify-between gap-4 rounded-card border border-border p-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-fg">List in Discover</p>
          <p className="mt-0.5 text-sm text-fg-muted">
            {qualified
              ? 'Show this community in the public Discover directory.'
              : 'Complete the checklist below to list this community.'}
          </p>
        </div>
        <Toggle checked={listed} onChange={setListed} label="List in Discover" disabled={toggleLocked} />
      </div>

      <label className="block">
        <span className={`${fieldLabelClasses} mb-1.5 block`}>Category</span>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className={`${fieldControlClasses} h-11 w-full px-3 md:text-sm`}
        >
          <option value="">Select a category…</option>
          {DISCOVERY_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className={`${fieldLabelClasses} mb-1.5 flex items-center justify-between`}>
          Search keywords <span className="text-caption font-normal tabular-nums text-fg-subtle">{keywords.length} / 120</span>
        </span>
        <input
          value={keywords}
          onChange={(e) => setKeywords(e.target.value.slice(0, 120))}
          placeholder="e.g. freelancing, remote work, Nigeria"
          className={`${fieldControlClasses} h-11 w-full px-4 md:text-sm`}
        />
        <span className="mt-1.5 block text-sm text-fg-subtle">Comma-separated words members might search for.</span>
      </label>

      <div className="rounded-card border border-border p-4">
        <p className="text-sm font-semibold text-fg">{qualified ? 'Ready to be discovered' : 'Before you list'}</p>
        <ul className="mt-3 space-y-2">
          {checklist.map((item) => (
            <li key={item.id} className="flex items-center gap-2 text-sm">
              {item.done ? (
                <CircleCheck size={18} className="shrink-0 text-success" aria-label="Done" />
              ) : (
                <Circle size={18} className="shrink-0 text-fg-subtle" aria-label="To do" />
              )}
              <span className={item.done ? 'text-fg-muted line-through' : 'text-fg'}>{item.label}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex items-center justify-end gap-4 border-t border-border pt-4">
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {saved && <p role="status" className="text-sm text-success">Saved.</p>}
        <Button onClick={save} isLoading={isPending}>
          Save changes
        </Button>
      </div>
    </div>
  )
}
