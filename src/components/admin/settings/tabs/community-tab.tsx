'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateCommunitySettings } from '@/actions/admin/community-settings'
import { Button } from '@/components/ui/button'
import { CategoriesEditor } from './categories-editor'
import { TOGGLEABLE_TABS, type CommunitySettings } from '../types'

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
        <h2 className="text-lg font-bold text-fg">Community</h2>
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
        <span className="mb-1.5 flex items-center justify-between text-xs font-medium text-fg-muted">
          Community rules <span className="text-fg-subtle">{rules.length} / 5000</span>
        </span>
        <textarea
          value={rules}
          onChange={(e) => setRules(e.target.value.slice(0, 5000))}
          rows={10}
          placeholder="1. Be respectful.&#10;2. No spam or self-promotion.&#10;3. Keep posts on-topic."
          className="w-full resize-y rounded-xl border border-border bg-surface-2 px-4 py-3 text-sm leading-relaxed text-fg focus:border-accent focus:outline-none"
        />
      </label>
      {error && <p className="text-sm text-danger">{error}</p>}
      {saved && <p className="text-sm text-success">Saved.</p>}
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
      <ul className="space-y-2">
        {TOGGLEABLE_TABS.map((tab) => {
          const on = visible.has(tab.key)
          return (
            <li
              key={tab.key}
              className="flex items-center justify-between rounded-lg border border-border bg-surface-2 px-4 py-3"
            >
              <span className="text-sm font-semibold text-fg">{tab.label}</span>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={`Show ${tab.label} tab`}
                onClick={() => toggle(tab.key)}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                  on ? 'bg-accent' : 'bg-border-strong'
                }`}
              >
                <span
                  className={`absolute top-0.5 size-5 rounded-full bg-white transition-transform ${
                    on ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </li>
          )
        })}
      </ul>
      {error && <p className="text-sm text-danger">{error}</p>}
      {saved && <p className="text-sm text-success">Saved.</p>}
      <div className="flex justify-end">
        <Button onClick={save} isLoading={isPending}>
          Save tabs
        </Button>
      </div>
    </div>
  )
}
