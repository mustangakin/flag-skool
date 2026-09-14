'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { searchCommunity, type SearchResults } from '@/actions/search'
import { useOnClickOutside } from '@/hooks/use-on-click-outside'
import { Avatar } from '@/components/ui/avatar'

const EMPTY: SearchResults = { posts: [], members: [], courses: [] }

export function SearchBar({ slug }: { slug: string }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResults>(EMPTY)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useOnClickOutside(ref, () => setOpen(false), open)

  useEffect(() => {
    const q = query.trim()
    // All state updates happen inside the debounce callback (never synchronously
    // in the effect body) so short queries just clear on the next tick.
    const id = setTimeout(async () => {
      if (q.length < 2) {
        setResults(EMPTY)
        setOpen(false)
        return
      }
      const r = await searchCommunity(q)
      setResults(r)
      setOpen(true)
    }, 200)
    return () => clearTimeout(id)
  }, [query])

  const hasResults = results.posts.length + results.members.length + results.courses.length > 0

  return (
    <div className="relative w-full" ref={ref}>
      <div className="flex h-10 items-center gap-2.5 rounded-full border border-border bg-surface-2 px-4 text-sm text-fg-subtle transition-colors focus-within:border-border-strong focus-within:bg-surface">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="size-[18px] shrink-0">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3-3" strokeLinecap="round" />
        </svg>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => query.trim().length >= 2 && setOpen(true)}
          placeholder="Search"
          className="w-full bg-transparent text-fg placeholder:text-fg-subtle focus:outline-none"
        />
      </div>

      {open && query.trim().length >= 2 && (
        <div className="absolute left-0 right-0 z-50 mt-2 max-h-96 overflow-y-auto rounded-card border border-border bg-surface shadow-lg">
          {!hasResults ? (
            <p className="px-4 py-6 text-center text-sm text-fg-subtle">No results.</p>
          ) : (
            <div className="py-1">
              {results.members.map((m) => (
                <Link
                  key={`m-${m.id}`}
                  href={`/u/${m.handle ?? m.id}`}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 px-4 py-2 hover:bg-surface-2"
                >
                  <Avatar src={m.avatarUrl} name={m.name} size="xs" />
                  <span className="text-sm text-fg">{m.name}</span>
                </Link>
              ))}
              {results.courses.map((c) => (
                <Link
                  key={`c-${c.slug}`}
                  href={`/${slug}/classroom/${c.slug}`}
                  onClick={() => setOpen(false)}
                  className="block px-4 py-2 text-sm text-fg hover:bg-surface-2"
                >
                  📚 {c.title}
                </Link>
              ))}
              {results.posts.map((p) => (
                <Link
                  key={`p-${p.id}`}
                  href={`/${slug}/community/post/${p.id}`}
                  onClick={() => setOpen(false)}
                  className="block px-4 py-2 hover:bg-surface-2"
                >
                  <span className="line-clamp-1 text-sm text-fg">{p.title}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
