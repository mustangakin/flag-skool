import type { ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import type { Community } from '@prisma/client'
import { Link2, Plus, Settings } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { PlaceholderCover } from '@/components/ui/placeholder-cover'
import { buttonClasses } from '@/components/ui/button-classes'
import { Avatar } from '@/components/ui/avatar'
import type { CommunityStats } from '@/lib/community'
import { displayHost } from '@/lib/app-url'
import { communityLinkHref, isInternalLink, parseCommunityLinks } from '@/lib/community-links'
import { ExpandableText } from '@/components/community/expandable-text'

export type InfoCardMember = { id: string; name: string; avatarUrl: string | null }

type CommunityInfoCardProps = {
  community: Community
  stats: CommunityStats
  isAdmin: boolean
  memberAvatars?: InfoCardMember[]
  showPoweredBy?: boolean
  /** Replaces the admin SETTINGS button, e.g. the Join button on the public About page. */
  action?: ReactNode
}

function StatCell({ value, label }: { value: number; label: string }) {
  return (
    <div className="text-center">
      <p className="stat text-title-md text-fg">{value.toLocaleString()}</p>
      <p className="mt-1 text-caption text-fg-subtle">{label}</p>
    </div>
  )
}

/** Right-rail card: cover, name, URL, description, links, stats, members, settings. */
export function CommunityInfoCard({
  community,
  stats,
  isAdmin,
  memberAvatars = [],
  showPoweredBy = false,
  action,
}: CommunityInfoCardProps) {
  const links = parseCommunityLinks(community.links)
  const cover = community.cover_image_path

  return (
    <div className="space-y-2">
      <Card className="overflow-hidden">
        <div className="relative aspect-[16/9] w-full border-b border-border bg-surface-2">
          {cover ? (
            // The cover is the first thing people see on the About page, so fetch it up front.
            <Image
              src={cover}
              alt={community.name}
              fill
              loading="eager"
              fetchPriority="high"
              className="object-cover"
              sizes="(min-width:1024px) 320px, 100vw"
            />
          ) : (
            <PlaceholderCover title={community.name} />
          )}
        </div>

        <div className="p-4">
          <h2 className="text-title-sm font-semibold text-fg">{community.name}</h2>
          <p className="mt-0.5 text-caption text-fg-subtle">{displayHost()}/{community.slug}</p>
          {community.description && <ExpandableText text={community.description} className="mt-3" />}

          {links.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {links.map((l, i) => {
                const label = (
                  <>
                    <Link2 size={16} aria-hidden className="shrink-0 text-fg-subtle" />
                    <span>{l.emoji ? `${l.emoji} ` : ''}{l.label}</span>
                  </>
                )
                const linkClasses = 'flex items-center gap-2 text-sm text-fg hover:text-link'
                return (
                  <li key={`${i}-${l.label}`}>
                    {isInternalLink(l.url) ? (
                      <Link href={communityLinkHref(community.slug, l.url)} className={linkClasses}>
                        {label}
                      </Link>
                    ) : (
                      <a href={l.url} target="_blank" rel="noopener noreferrer" className={linkClasses}>
                        {label}
                      </a>
                    )}
                  </li>
                )
              })}
            </ul>
          )}

          {links.length === 0 && isAdmin && !action && (
            <Link
              href="?settings=general"
              scroll={false}
              className="mt-3 flex items-center gap-2 text-sm text-fg-subtle hover:text-link"
            >
              <Plus size={16} aria-hidden className="shrink-0" />
              Add links, like “Start Here”
            </Link>
          )}

          <div className="mt-4 grid grid-cols-3 divide-x divide-border border-y border-border py-3.5">
            <StatCell value={stats.memberCount} label="Members" />
            <StatCell value={stats.onlineCount} label="Online" />
            <StatCell value={stats.adminCount} label="Admins" />
          </div>

          {memberAvatars.length > 0 && (
            <div className="mt-3 flex -space-x-1.5">
              {memberAvatars.slice(0, 8).map((m) => (
                <span key={m.id} className="rounded-full ring-2 ring-surface">
                  <Avatar src={m.avatarUrl} name={m.name} size="xs" />
                </span>
              ))}
            </div>
          )}

          {action ? (
            <div className="mt-4">{action}</div>
          ) : isAdmin && (
            <Link
              href="?settings=general"
              scroll={false}
              className={`mt-4 w-full ${buttonClasses({ variant: 'secondary' })}`}
            >
              <Settings size={16} aria-hidden />
              Settings
            </Link>
          )}
        </div>
      </Card>

      {showPoweredBy && (
        <p className="text-center text-caption text-fg-subtle">
          Powered by{' '}
          <Link href="/" className="font-semibold text-fg-muted hover:text-fg">
            Flag Skool
          </Link>
        </p>
      )}
    </div>
  )
}
