'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Search } from 'lucide-react'
import { DISCOVER_CATEGORIES } from '@/lib/discover-categories'
import { Pill } from '@/components/ui/pill'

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
    <div className="space-y-4">
      <form onSubmit={submitSearch} role="search" className="max-w-xl">
        <label className="flex h-11 items-center gap-2.5 rounded-lg border border-input bg-surface px-3.5 transition-colors focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/15">
          <Search size={18} aria-hidden className="shrink-0 text-fg-subtle" />
          <span className="sr-only">Search communities</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or topic"
            className="h-full w-full bg-transparent text-base text-fg placeholder:text-fg-subtle focus:outline-none"
          />
        </label>
      </form>

      {/* One scrollable row on phones, wrapping on wider screens. */}
      <div
        role="group"
        aria-label="Categories"
        className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0"
      >
        {PILLS.map((category) => (
          <Pill key={category} active={category === activeCategory} onClick={() => selectCategory(category)}>
            {category}
          </Pill>
        ))}
      </div>
    </div>
  )
}
