'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateCommunitySettings } from '@/actions/admin/community-settings'
import { Button } from '@/components/ui/button'
import { CategoriesEditor } from './categories-editor'
import { TOGGLEABLE_TABS, type CommunitySettings } from '../types'
import { fieldControlClasses, fieldLabelClasses } from '@/components/ui/field'
import { Toggle } from '../settings-ui'

type Section = 'categories' | 'rules' | 'tabs'

const SECTIONS: { key: Section; label: string }[] = [
  { key: 'categories', label: 'Categories' },
  { key: 'rules', label: 'Rules' },
  { key: 'tabs', label: 'Tabs' },
]

export function CommunityTab({ community }: { community: CommunitySettings }) {
  const [section, setSection] = useState<Section>('categories')

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-title-md text-fg">Community</h2>
        <p className="mt-1 text-sm text-fg-muted">Categories, rules, and which tabs members see.</p>
      </div>

      <div className="flex gap-1 rounded-lg bg-surface-2 p-1">
        {SECTIONS.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setSection(s.key)}
            className={`flex-1 rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${
              section === s.key ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted hover:text-fg'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {section === 'categories' && <CategoriesEditor />}
      {section === 'rules' && <RulesEditor community={community} />}
      {section === 'tabs' && <TabsEditor community={community} />}
    </div>
  )
}

function RulesEditor({ community }: { community: CommunitySettings }) {
  const [rules, setRules] = useState(community.rules ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function save() {
    setError(null)
    setSaved(false)
    startTransition(async () => {
      const res = await updateCommunitySettings({ rules: rules.trim() || null })
      if (res.success) {
        setSaved(true)
        router.refresh()
      } else {
        setError(res.error)
      }
    })
  }

  return (
    <div className="space-y-3">
      <label className="block">
        <span className={`${fieldLabelClasses} mb-1.5 flex items-center justify-between`}>
          Community rules <span className="text-caption font-normal tabular-nums text-fg-subtle">{rules.length} / 5000</span>
        </span>
        <textarea
          value={rules}
          onChange={(e) => setRules(e.target.value.slice(0, 5000))}
          rows={10}
          placeholder="1. Be respectful.&#10;2. No spam or self-promotion.&#10;3. Keep posts on-topic."
          className={`${fieldControlClasses} w-full resize-y px-4 py-3 leading-relaxed md:text-sm`}
        />
      </label>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {saved && <p role="status" className="text-sm text-success">Saved.</p>}
      <div className="flex justify-end">
        <Button onClick={save} isLoading={isPending}>
          Save rules
        </Button>
      </div>
    </div>
  )
}

function TabsEditor({ community }: { community: CommunitySettings }) {
  // null visibleTabs = every tab shown. Otherwise it lists the visible toggleable keys.
  const initialVisible = new Set(community.visibleTabs ?? TOGGLEABLE_TABS.map((t) => t.key))
  const [visible, setVisible] = useState<Set<string>>(initialVisible)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function toggle(key: string) {
    setVisible((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function save() {
    setError(null)
    setSaved(false)
    const ordered = TOGGLEABLE_TABS.filter((t) => visible.has(t.key)).map((t) => t.key)
    startTransition(async () => {
      const res = await updateCommunitySettings({ visibleTabs: ordered })
      if (res.success) {
        setSaved(true)
        router.refresh()
      } else {
        setError(res.error)
      }
    })
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-fg-muted">
        <span className="font-semibold text-fg">Community</span> and{' '}
        <span className="font-semibold text-fg">About</span> are always visible. Toggle the rest.
      </p>
      <ul className="divide-y divide-border rounded-card border border-border">
        {TOGGLEABLE_TABS.map((tab) => (
          <li key={tab.key} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2.5">
            <span className="text-sm font-medium text-fg">{tab.label}</span>
            <Toggle checked={visible.has(tab.key)} onChange={() => toggle(tab.key)} label={`Show ${tab.label} tab`} />
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {saved && <p role="status" className="text-sm text-success">Saved.</p>}
      <div className="flex justify-end">
        <Button onClick={save} isLoading={isPending}>
          Save tabs
        </Button>
      </div>
    </div>
  )
}
