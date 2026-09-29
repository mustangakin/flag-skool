import Link from 'next/link'
import Image from 'next/image'
import type { DiscoverCommunity } from '@/lib/discover'
import { CommunityIcon } from '@/components/community/community-icon'
import { PlaceholderCover } from '@/components/ui/placeholder-cover'

type DiscoverCardProps = {
  community: DiscoverCommunity
  /** The first card on a page is the LCP candidate: load its cover eagerly. */
  isPriority?: boolean
}

/** A single community card in the Discover grid. Whole card links to its landing. */
export function DiscoverCard({ community, isPriority = false }: DiscoverCardProps) {
  const members = `${community.memberCount.toLocaleString()} ${community.memberCount === 1 ? 'member' : 'members'}`

  return (
    <Link
      href={`/${community.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-card border border-border bg-surface transition-colors hover:border-border-strong"
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-border bg-surface-2">
        {community.coverImagePath ? (
          <Image
            src={community.coverImagePath}
            alt=""
            fill
            priority={isPriority}
            className="object-cover"
            sizes="(min-width:1024px) 30vw, (min-width:640px) 45vw, 90vw"
          />
        ) : (
          <PlaceholderCover title={community.name} />
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-2.5">
          <CommunityIcon name={community.name} iconPath={community.iconPath} size={28} />
          <h3 className="min-w-0 truncate text-title-sm font-semibold text-fg">{community.name}</h3>
        </div>
        {community.description && (
          <p className="mt-2 line-clamp-2 text-sm text-fg-muted">{community.description}</p>
        )}
        <p className="mt-auto flex items-center gap-1.5 pt-4 text-caption text-fg-subtle tabular-nums">
          <span>{members}</span>
          <span aria-hidden>·</span>
          <span className="font-semibold text-fg-muted">{community.priceLabel}</span>
        </p>
      </div>
    </Link>
  )
}
