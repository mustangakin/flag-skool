'use client'

import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Check, ChevronsUpDown, Compass, Plus, Search } from 'lucide-react'
import { CommunityIcon } from '@/components/community/community-icon'
import { useOnClickOutside } from '@/hooks/use-on-click-outside'
import type { SwitcherCommunity } from '@/lib/community'

/**
 * Top-left community switcher: current community + a dropdown with search,
 * Create / Discover links, and the list of communities the user belongs to.
 */
export function CommunitySwitcher({
  current,
  communities,
}: {
  current: { name: string; slug: string; iconPath: string | null }
  communities: SwitcherCommunity[]
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  useOnClickOutside(ref, () => setOpen(false), open)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return communities
    return communities.filter((c) => c.name.toLowerCase().includes(q))
  }, [communities, query])

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Switch community"
        onClick={() => setOpen((v) => !v)}
        className="flex min-w-0 shrink items-center gap-2.5 rounded-lg p-1 pr-2 transition-colors hover:bg-surface-2"
      >
        <CommunityIcon name={current.name} iconPath={current.iconPath} />
        <span className="max-w-[9rem] truncate font-display text-[1.0625rem] leading-none text-fg sm:max-w-[14rem]">
          {current.name}
        </span>
        <ChevronsUpDown size={16} aria-hidden className="shrink-0 text-fg-subtle" />
      </button>

      {open && (
        <div className="absolute left-0 z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-card border border-border bg-surface shadow-pop">
          <div className="p-2">
            <div className="flex h-9 items-center gap-2 rounded-lg bg-surface-2 px-3">
              <Search size={16} aria-hidden className="shrink-0 text-fg-subtle" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find a community"
                aria-label="Find a community"
                className="h-full w-full bg-transparent text-base text-fg md:text-sm placeholder:text-fg-subtle focus:outline-none"
              />
            </div>
          </div>

          <div className="border-t border-border p-1">
            <Link
              href="/create"
              onClick={() => setOpen(false)}
              className="flex min-h-10 items-center gap-2.5 rounded-md px-2 text-sm text-fg hover:bg-surface-2"
            >
              <span className="grid size-8 place-items-center rounded-lg border border-border text-fg-muted">
                <Plus size={16} aria-hidden />
              </span>
              Create a community
            </Link>
            <Link
              href="/discover"
              onClick={() => setOpen(false)}
              className="flex min-h-10 items-center gap-2.5 rounded-md px-2 text-sm text-fg hover:bg-surface-2"
            >
              <span className="grid size-8 place-items-center rounded-lg border border-border text-fg-muted">
                <Compass size={16} aria-hidden />
              </span>
              Discover communities
            </Link>
          </div>

          <div className="max-h-72 overflow-y-auto border-t border-border p-1">
            {filtered.length === 0 ? (
              <p className="px-3 py-3 text-sm text-fg-muted">No community by that name.</p>
            ) : (
              filtered.map((c) => {
                const active = c.slug === current.slug
                return (
                  <Link
                    key={c.id}
                    href={`/${c.slug}/community`}
                    target={active ? undefined : '_blank'}
                    rel={active ? undefined : 'noopener noreferrer'}
                    onClick={() => setOpen(false)}
                    aria-current={active ? 'true' : undefined}
                    className={`flex min-h-11 items-center gap-2.5 rounded-md px-2 text-sm transition-colors ${
                      active ? 'bg-surface-2 font-semibold text-fg' : 'text-fg-muted hover:bg-surface-2 hover:text-fg'
                    }`}
                  >
                    <CommunityIcon name={c.name} iconPath={c.iconPath} />
                    <span className="min-w-0 flex-1 truncate">{c.name}</span>
                    {active && <Check size={16} aria-hidden className="shrink-0 text-fg" />}
                  </Link>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
