import Link from 'next/link'
import Image from 'next/image'
import type { SwitcherCommunity } from '@/lib/community'

function CommunityIcon({ name, iconPath }: { name: string; iconPath: string | null }) {
  if (iconPath) {
    return (
      <span className="relative block size-11 shrink-0 overflow-hidden rounded-xl">
        <Image src={iconPath} alt="" fill className="object-cover" sizes="44px" />
      </span>
    )
  }
  return (
    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-sm font-bold text-accent-fg">
      {name.slice(0, 2).toUpperCase()}
    </span>
  )
}

/**
 * "Your communities" strip shown to signed-in users on Discover — every
 * community they own or belong to, including unlisted ones they created that
 * never appear in the public directory. Each card links straight into the feed.
 */
export function YourCommunities({ communities }: { communities: SwitcherCommunity[] }) {
  if (communities.length === 0) return null

  return (
    <section aria-labelledby="your-communities-heading" className="mb-10">
      <h2 id="your-communities-heading" className="mb-3 text-sm font-bold uppercase tracking-wide text-fg-subtle">
        Your communities
      </h2>
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {communities.map((c) => (
          <Link
            key={c.id}
            href={`/${c.slug}/community`}
            className="flex w-56 shrink-0 snap-start items-center gap-3 rounded-card border border-border bg-surface px-4 py-3 shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:shadow-pop"
          >
            <CommunityIcon name={c.name} iconPath={c.iconPath} />
            <span className="min-w-0">
              <span className="block truncate font-semibold text-fg">{c.name}</span>
              <span className="block text-xs text-fg-subtle">Open community →</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
