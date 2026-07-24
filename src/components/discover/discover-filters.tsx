'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { DISCOVER_CATEGORIES } from '@/lib/discover-categories'

const CATEGORY_EMOJI: Record<string, string> = {
  Trending: '🔥',
  Business: '💼',
  Money: '💰',
  'Personal development': '🌱',
  'Health & fitness': '🏋️',
  Tech: '💻',
  Career: '🚀',
  'Content creation': '🎬',
  Education: '📚',
  Relationships: '❤️',
  Spirituality: '🙏',
  Hobbies: '🎨',
}

const PILLS = ['Trending', ...DISCOVER_CATEGORIES]

export function DiscoverFilters({
  activeCategory,
  initialQuery,
}: {
  activeCategory: string
  initialQuery: string
}) {
  const router = useRouter()
  const params = useSearchParams()
  const [query, setQuery] = useState(initialQuery)

  function apply(next: URLSearchParams) {
    const qs = next.toString()
    router.push(qs ? `/discover?${qs}` : '/discover')
  }

  function selectCategory(category: string) {
    const next = new URLSearchParams(params.toString())
    if (category === 'Trending') next.delete('category')
    else next.set('category', category)
    apply(next)
  }

  function submitSearch(e: React.FormEvent) {
    e.preventDefault()
    const next = new URLSearchParams(params.toString())
    if (query.trim()) next.set('q', query.trim())
    else next.delete('q')
    apply(next)
  }

  return (
    <div className="space-y-5">
      <form onSubmit={submitSearch} className="mx-auto max-w-2xl">
        <div className="flex h-14 items-center gap-3 rounded-2xl border border-border bg-surface-2 px-5 focus-within:border-accent">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-5 shrink-0 text-fg-subtle">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search for anything"
            className="h-full w-full bg-transparent text-base text-fg placeholder:text-fg-subtle focus:outline-none"
          />
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-center gap-2">
        {PILLS.map((category) => {
          const active = category === activeCategory
          return (
            <button
              key={category}
              type="button"
              onClick={() => selectCategory(category)}
              className={`flex items-center gap-1.5 rounded-pill border px-3.5 py-2 text-sm font-medium transition-colors ${
                active
                  ? 'border-transparent bg-surface-3 text-fg'
                  : 'border-border text-fg-muted hover:bg-surface-2 hover:text-fg'
              }`}
            >
              <span aria-hidden>{CATEGORY_EMOJI[category] ?? '•'}</span>
              {category}
            </button>
          )
        })}
      </div>
    </div>
  )
}
