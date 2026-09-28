import Link from 'next/link'
import { Plus } from 'lucide-react'
import { BrandGlyph } from '@/components/layout/brand-mark'
import { CommunityIcon } from '@/components/community/community-icon'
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
      className="group relative grid place-items-center"
    >
      {/* Active marker: a short ink bar on the rail edge, Linear-style. */}
      <span
        aria-hidden
        className={`absolute -left-2.5 h-5 w-1 rounded-r-full bg-fg transition-opacity ${
          active ? 'opacity-100' : 'opacity-0 group-hover:opacity-30'
        }`}
      />
      <CommunityIcon
        name={community.name}
        iconPath={community.iconPath}
        size={40}
        className={active ? '' : 'opacity-70 transition-opacity group-hover:opacity-100'}
      />
    </Link>
  )
}

/**
 * Persistent left rail (lg+) of every community the user belongs to (owned and
 * joined), plus a create button. Dimmer than the content so the page leads.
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
      className="fixed left-0 top-0 z-30 hidden h-screen w-16 flex-col items-center border-r border-border bg-sidebar lg:flex"
    >
      <Link href="/discover" aria-label="Flag Skool home" className="grid h-14 w-full place-items-center">
        <BrandGlyph className="size-7" />
      </Link>
      <div className="scrollbar-none flex w-full flex-1 flex-col items-center gap-2.5 overflow-y-auto border-t border-border pt-3">
        {communities.map((c) => (
          <RailIcon key={c.id} community={c} active={c.slug === activeSlug} />
        ))}
        <Link
          href="/create"
          title="Create a community"
          aria-label="Create a community"
          className="grid size-10 shrink-0 place-items-center rounded-card border border-dashed border-border-strong text-fg-subtle transition-colors hover:border-fg-subtle hover:text-fg"
        >
          <Plus size={18} aria-hidden />
        </Link>
      </div>
    </nav>
  )
}
