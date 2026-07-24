import Link from 'next/link'
import Image from 'next/image'
import type { DiscoverCommunity } from '@/lib/discover'

function CommunityIcon({ community }: { community: DiscoverCommunity }) {
  if (community.iconPath) {
    return (
      <span className="relative block size-8 shrink-0 overflow-hidden rounded-lg">
        <Image src={community.iconPath} alt="" fill className="object-cover" sizes="32px" />
      </span>
    )
  }
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-link text-xs font-bold text-white">
      {community.name.slice(0, 2).toUpperCase()}
    </span>
  )
}

/** A single community card in the Discover grid. Whole card links to its landing. */
export function DiscoverCard({ community }: { community: DiscoverCommunity }) {
  return (
    <Link
      href={`/${community.slug}`}
      className="group flex flex-col overflow-hidden rounded-card border border-border bg-surface shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:shadow-pop"
    >
      <div className="relative aspect-[16/9] w-full bg-surface-2">
        {community.coverImagePath ? (
          <Image
            src={community.coverImagePath}
            alt={community.name}
            fill
            className="object-cover"
            sizes="(min-width:1024px) 30vw, (min-width:640px) 45vw, 90vw"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-accent/25 to-surface-2" />
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-2.5">
          <CommunityIcon community={community} />
          <h3 className="min-w-0 truncate font-bold text-fg">{community.name}</h3>
        </div>
        {community.description && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-fg-muted">
            {community.description}
          </p>
        )}
        <p className="mt-auto pt-4 text-xs font-medium text-fg-subtle">
          {community.memberCount.toLocaleString()} {community.memberCount === 1 ? 'Member' : 'Members'}
          {' · '}
          {community.priceLabel}
        </p>
      </div>
    </Link>
  )
}
