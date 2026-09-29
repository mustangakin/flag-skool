'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { BookOpen, FileText, Search } from 'lucide-react'
import { searchCommunity, type SearchResults } from '@/actions/search'
import { useOnClickOutside } from '@/hooks/use-on-click-outside'
import { Avatar } from '@/components/ui/avatar'

const EMPTY: SearchResults = { posts: [], members: [], courses: [] }

type SearchBarProps = {
  slug: string
  autoFocus?: boolean
  /** Called after a result is chosen (the mobile sheet closes itself). */
  onNavigate?: () => void
}

const resultClasses = 'flex min-h-10 items-center gap-2.5 rounded-md px-3 py-1.5 text-sm text-fg hover:bg-surface-2'

function GroupLabel({ children }: { children: React.ReactNode }) {
  return <p className="eyebrow px-3 pb-1 pt-2.5">{children}</p>
}

export function SearchBar({ slug, autoFocus = false, onNavigate }: SearchBarProps) {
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

  function choose() {
    setOpen(false)
    onNavigate?.()
  }

  return (
    <div className="relative w-full" ref={ref}>
      <label className="flex h-10 items-center gap-2.5 rounded-lg border border-transparent bg-surface-2 px-3.5 text-fg-subtle transition-colors focus-within:border-border-strong focus-within:bg-surface">
        <Search size={18} aria-hidden className="shrink-0" />
        <span className="sr-only">Search this community</span>
        <input
          type="search"
          value={query}
          autoFocus={autoFocus}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => query.trim().length >= 2 && setOpen(true)}
          placeholder="Search posts, members, courses"
          className="w-full bg-transparent text-base text-fg placeholder:text-fg-subtle focus:outline-none md:text-sm"
        />
      </label>

      {open && query.trim().length >= 2 && (
        <div className="absolute left-0 right-0 z-50 mt-2 max-h-96 overflow-y-auto rounded-card border border-border bg-surface p-1 shadow-pop">
          {!hasResults ? (
            <p className="px-4 py-6 text-center text-sm text-fg-muted">
              Nothing matches &ldquo;{query.trim()}&rdquo;. Try a name, course or post title.
            </p>
          ) : (
            <>
              {results.members.length > 0 && <GroupLabel>Members</GroupLabel>}
              {results.members.map((m) => (
                <Link key={`m-${m.id}`} href={`/u/${m.handle ?? m.id}`} onClick={choose} className={resultClasses}>
                  <Avatar src={m.avatarUrl} name={m.name} size="xs" />
                  <span className="truncate">{m.name}</span>
                </Link>
              ))}
              {results.courses.length > 0 && <GroupLabel>Courses</GroupLabel>}
              {results.courses.map((c) => (
                <Link key={`c-${c.slug}`} href={`/${slug}/classroom/${c.slug}`} onClick={choose} className={resultClasses}>
                  <BookOpen size={16} aria-hidden className="shrink-0 text-fg-subtle" />
                  <span className="truncate">{c.title}</span>
                </Link>
              ))}
              {results.posts.length > 0 && <GroupLabel>Posts</GroupLabel>}
              {results.posts.map((p) => (
                <Link key={`p-${p.id}`} href={`/${slug}/community/post/${p.id}`} onClick={choose} className={resultClasses}>
                  <FileText size={16} aria-hidden className="shrink-0 text-fg-subtle" />
                  <span className="line-clamp-1">{p.title}</span>
                </Link>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  )
}
