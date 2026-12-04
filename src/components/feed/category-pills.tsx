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
    // A new filter starts from its first page.
    next.delete('page')
    const qs = next.toString()
    const base = `/${slug}/community`
    router.push(qs ? `${base}?${qs}` : base)
  }

  return (
    <div role="group" aria-label="Categories" className="scrollbar-none -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <Pill active={!active} onClick={() => select(null)}>
        All
      </Pill>
      {categories.map((cat) => (
        <Pill key={cat.slug} active={active === cat.slug} onClick={() => select(cat.slug)}>
          {cat.emoji && <span aria-hidden>{cat.emoji}</span>}
          {cat.name}
        </Pill>
      ))}
    </div>
  )
}
