'use client'

import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useOnClickOutside } from '@/hooks/use-on-click-outside'
import type { SwitcherCommunity } from '@/lib/community'

function CommunityIcon({ name, iconPath, size = 32 }: { name: string; iconPath: string | null; size?: number }) {
  const cls = 'shrink-0 overflow-hidden rounded-lg'
  if (iconPath) {
    return (
      <span className={`relative block ${cls}`} style={{ width: size, height: size }}>
        <Image src={iconPath} alt="" fill className="object-cover" sizes={`${size}px`} />
      </span>
    )
  }
  return (
    <span
      className={`grid place-items-center ${cls} bg-accent font-bold text-accent-fg`}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {name.slice(0, 2).toUpperCase()}
    </span>
  )
}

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
        className="flex shrink-0 items-center gap-2 rounded-lg py-1 pr-1.5 hover:bg-surface-2"
      >
        <CommunityIcon name={current.name} iconPath={current.iconPath} />
        <span className="hidden max-w-[14rem] truncate text-[0.95rem] font-semibold text-fg sm:inline">
          {current.name}
        </span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-4 shrink-0 text-fg-subtle">
          <path d="m8 9 4-4 4 4M16 15l-4 4-4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 z-50 mt-2 w-80 overflow-hidden rounded-card border border-border bg-surface shadow-pop">
          <div className="p-2">
            <div className="flex h-9 items-center gap-2 rounded-lg bg-surface-2 px-3">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-4 shrink-0 text-fg-subtle">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" strokeLinecap="round" />
              </svg>
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                className="h-full w-full bg-transparent text-sm text-fg placeholder:text-fg-subtle focus:outline-none"
              />
            </div>
          </div>

          <div className="border-t border-border py-1">
            <Link
              href="/create"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-fg hover:bg-surface-2"
            >
              <span className="grid size-8 place-items-center rounded-lg bg-surface-2 text-lg text-fg-muted">+</span>
              Create a community
            </Link>
            <Link
              href="/discover"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-fg hover:bg-surface-2"
            >
              <span className="grid size-8 place-items-center rounded-lg bg-surface-2 text-fg-muted">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="size-4">
                  <circle cx="12" cy="12" r="9" />
                  <path d="m15 9-3.5 1.5L10 14l3.5-1.5L15 9Z" strokeLinejoin="round" />
                </svg>
              </span>
              Discover communities
            </Link>
          </div>

          <div className="max-h-72 overflow-y-auto border-t border-border py-1">
            {filtered.length === 0 ? (
              <p className="px-4 py-3 text-sm text-fg-subtle">No communities found.</p>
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
                    className={`flex items-center gap-2.5 px-3 py-2 text-sm font-medium transition-colors ${
                      active ? 'bg-accent/15 text-fg' : 'text-fg-muted hover:bg-surface-2 hover:text-fg'
                    }`}
                  >
                    <CommunityIcon name={c.name} iconPath={c.iconPath} />
                    <span className="min-w-0 truncate">{c.name}</span>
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
