'use client'

import { useState } from 'react'
import { BookOpen, Globe, Lock, Users } from 'lucide-react'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ChoiceCard } from '@/components/ui/choice-card'
import { EmptyState } from '@/components/ui/empty-state'
import { fieldControlClasses, fieldLabelClasses } from '@/components/ui/field'
import { ListRow } from '@/components/ui/list-row'
import { PageHeader } from '@/components/ui/page-header'
import { Pill } from '@/components/ui/pill'
import { Skeleton } from '@/components/ui/skeleton'
import { Stat } from '@/components/ui/stat'

const SURFACES = ['bg-bg', 'bg-surface', 'bg-surface-2', 'bg-surface-3', 'bg-sidebar'] as const
const INKS = ['bg-fg', 'bg-fg-muted', 'bg-fg-subtle', 'bg-border', 'bg-border-strong'] as const
const SIGNALS = ['bg-accent', 'bg-accent-soft', 'bg-success', 'bg-danger', 'bg-streak'] as const

const TYPE_SCALE = [
  ['text-display-xl', 'Display XL'],
  ['text-display-lg', 'Display L'],
  ['text-title-lg', 'Title L'],
  ['text-title-md', 'Title M'],
  ['text-title-sm font-semibold', 'Title S'],
  ['text-base', 'Body 16'],
  ['text-sm', 'Body 14'],
  ['text-caption', 'Caption 12'],
] as const

function Swatches({ label, tokens }: { label: string; tokens: readonly string[] }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-fg-muted">{label}</p>
      <div className="grid grid-cols-5 gap-2">
        {tokens.map((t) => (
          <div key={t}>
            <div className={`h-12 rounded-lg border border-border ${t}`} />
            <p className="mt-1 truncate font-mono text-[11px] text-fg-subtle">{t.replace('bg-', '')}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function Panel({ theme }: { theme: 'light' | 'dark' }) {
  const [pill, setPill] = useState('all')
  const [choice, setChoice] = useState<'private' | 'public'>('private')

  return (
    <section data-theme={theme} className="space-y-10 rounded-2xl border border-border bg-bg p-6 text-fg">
      <PageHeader title={theme === 'light' ? 'Light' : 'Dark'} description="Every token and primitive, as shipped." />

      <div className="space-y-5">
        <Swatches label="Surfaces" tokens={SURFACES} />
        <Swatches label="Ink and lines" tokens={INKS} />
        <Swatches label="Signals" tokens={SIGNALS} />
      </div>

      <div className="space-y-3">
        {TYPE_SCALE.map(([cls, name]) => (
          <div key={name} className="flex items-baseline gap-4">
            <span className="w-24 shrink-0 font-mono text-[11px] text-fg-subtle">{name}</span>
            <span className={`truncate ${cls}`}>Learn it, then teach it</span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button>Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Delete</Button>
        <Button isLoading>Saving</Button>
        <Button size="sm">Small</Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {['all', 'announcements', 'wins'].map((key) => (
          <Pill key={key} active={pill === key} onClick={() => setPill(key)}>
            {key === 'all' ? 'All' : key[0].toUpperCase() + key.slice(1)}
          </Pill>
        ))}
        <Badge variant="draft" />
        <Badge variant="published" />
      </div>

      <label className="block max-w-sm">
        <span className={`${fieldLabelClasses} mb-1.5 block`}>Community name</span>
        <input className={`${fieldControlClasses} h-11 px-3`} placeholder="e.g. Naija Founders" />
      </label>

      <div role="radiogroup" aria-label="Privacy" className="grid gap-2 sm:grid-cols-2">
        <ChoiceCard icon={Lock} title="Private" description="Only members see inside." selected={choice === 'private'} onSelect={() => setChoice('private')} />
        <ChoiceCard icon={Globe} title="Public" description="Anyone can look around." selected={choice === 'public'} onSelect={() => setChoice('public')} />
      </div>

      <div className="flex gap-10">
        <Stat value="1,284" label="Members" />
        <Stat value="92%" label="Completion" />
        <Stat value="₦480k" label="This month" />
      </div>

      <div className="divide-y divide-border rounded-card border border-border bg-surface">
        <ListRow leading={<Avatar name="Ada Obi" size="md" level={4} />} title="Ada Obi" meta="Joined 3 days ago" href="#" />
        <ListRow leading={<BookOpen size={20} className="text-fg-muted" />} title="Pricing your first course" meta="12 lessons · 1h 40m" trailing={<Badge variant="published" />} />
      </div>

      <div className="space-y-2">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-4 w-full" />
      </div>

      <div className="rounded-card border border-border bg-surface">
        <EmptyState icon={Users} title="No members yet" description="Share your invite link to bring the first people in." action={<Button size="sm">Copy invite link</Button>} />
      </div>
    </section>
  )
}

/** Side-by-side light and dark panels; each sets its own data-theme so tokens resolve per panel. */
export function DesignReference() {
  return (
    <div className="space-y-6">
      <PageHeader title="Design reference" description="Source of truth: DESIGN.md at the repo root. Development only." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel theme="light" />
        <Panel theme="dark" />
      </div>
    </div>
  )
}
