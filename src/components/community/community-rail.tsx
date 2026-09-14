import Link from 'next/link'
import Image from 'next/image'
import type { SwitcherCommunity } from '@/lib/community'

function RailIcon({ community, active }: { community: SwitcherCommunity; active: boolean }) {
  // Skool-style: switching to another community opens it in a new browser tab;
  // the active one stays in place (clicking it is a no-op nav).
  return (
    <Link
      href={`/${community.slug}/community`}
      target={active ? undefined : '_blank'}
      rel={active ? undefined : 'noopener noreferrer'}
      title={community.name}
      aria-label={community.name}
      aria-current={active ? 'true' : undefined}
      className={`group relative grid size-11 place-items-center overflow-hidden rounded-xl transition-all ${
        active ? 'ring-2 ring-accent' : 'opacity-80 hover:opacity-100'
      }`}
    >
      {community.iconPath ? (
        <Image src={community.iconPath} alt="" fill className="object-cover" sizes="44px" />
      ) : (
        <span className="grid size-full place-items-center bg-accent text-sm font-bold text-accent-fg">
          {community.name.slice(0, 2).toUpperCase()}
        </span>
      )}
    </Link>
  )
}

/**
 * Persistent left rail (lg+) of every community the user belongs to (owned and
 * joined), plus a create button. Sits in the left margin outside the centered
 * content column.
 */
export function CommunityRail({
  communities,
  activeSlug,
}: {
  communities: SwitcherCommunity[]
  activeSlug: string
}) {
  if (communities.length === 0) return null

  return (
    <nav
      aria-label="Your communities"
      className="fixed left-0 top-0 z-30 hidden h-screen w-16 flex-col items-center gap-2 border-r border-border bg-bg pt-[4.5rem] lg:flex"
    >
      {communities.map((c) => (
        <RailIcon key={c.id} community={c} active={c.slug === activeSlug} />
      ))}
      <Link
        href="/create"
        title="Create a community"
        aria-label="Create a community"
        className="grid size-11 place-items-center rounded-xl border border-dashed border-border-strong text-xl text-fg-muted transition-colors hover:border-link hover:text-fg"
      >
        +
      </Link>
    </nav>
  )
}
