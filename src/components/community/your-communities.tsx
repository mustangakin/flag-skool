import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { CommunityIcon } from '@/components/community/community-icon'
import type { SwitcherCommunity } from '@/lib/community'

/**
 * "Your communities" strip shown to signed-in users on Discover — every
 * community they own or belong to, including unlisted ones they created that
 * never appear in the public directory. Each card links straight into the feed.
 */
export function YourCommunities({ communities }: { communities: SwitcherCommunity[] }) {
  if (communities.length === 0) return null

  return (
    <section aria-labelledby="your-communities-heading" className="mb-10 border-b border-border pb-10">
      <h2 id="your-communities-heading" className="mb-3 text-title-sm font-semibold text-fg">
        Your communities
      </h2>
      <div className="scrollbar-none -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {communities.map((c) => (
          <Link
            key={c.id}
            href={`/${c.slug}/community`}
            className="group flex w-60 shrink-0 snap-start items-center gap-3 rounded-card border border-border bg-surface p-3 transition-colors hover:border-border-strong"
          >
            <CommunityIcon name={c.name} iconPath={c.iconPath} size={40} />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">{c.name}</span>
            <ChevronRight size={16} aria-hidden className="shrink-0 text-fg-subtle transition-colors group-hover:text-fg" />
          </Link>
        ))}
      </div>
    </section>
  )
}
