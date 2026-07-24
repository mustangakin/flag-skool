'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useCommunitySlug } from '@/hooks/use-community-slug'
import { Pill } from '@/components/ui/pill'

export type CategoryPill = { name: string; slug: string; emoji: string | null }

type CategoryPillsProps = {
  categories: CategoryPill[]
}

/** Horizontal category filters. Selection is reflected in the `?category=` URL param. */
export function CategoryPills({ categories }: CategoryPillsProps) {
  const router = useRouter()
  const params = useSearchParams()
  const slug = useCommunitySlug()
  const active = params.get('category')

  function select(categorySlug: string | null) {
    const next = new URLSearchParams(params.toString())
    if (categorySlug) next.set('category', categorySlug)
    else next.delete('category')
    const qs = next.toString()
    const base = `/${slug}/community`
    router.push(qs ? `${base}?${qs}` : base)
  }

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1">
      <Pill active={!active} onClick={() => select(null)}>
        All
      </Pill>
      {categories.map((cat) => (
        <Pill key={cat.slug} active={active === cat.slug} onClick={() => select(cat.slug)}>
          {cat.emoji ? `${cat.emoji} ` : ''}
          {cat.name}
        </Pill>
      ))}
      <button
        type="button"
        aria-label="Filter posts"
        className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-fg-muted transition-colors hover:bg-surface-3 hover:text-fg"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="size-4">
          <path d="M4 6h16M7 12h10M10 18h4" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  )
}
