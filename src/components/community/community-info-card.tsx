import type { ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import type { Community } from '@prisma/client'
import { Link2, Settings } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { PlaceholderCover } from '@/components/ui/placeholder-cover'
import { buttonClasses } from '@/components/ui/button-classes'
import { Avatar } from '@/components/ui/avatar'
import type { CommunityStats } from '@/lib/community'
import { displayHost } from '@/lib/app-url'

export type InfoCardMember = { id: string; name: string; avatarUrl: string | null }
type CommunityLink = { label: string; url: string; emoji?: string }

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

function parseLinks(raw: Community['links']): CommunityLink[] {
  if (!Array.isArray(raw)) return []
  return (raw as unknown[]).filter(
    (l): l is CommunityLink =>
      typeof l === 'object' && l !== null && 'label' in l && 'url' in l,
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
  const links = parseLinks(community.links)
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
          {community.description && (
            <p className="mt-3 line-clamp-4 text-sm text-fg-muted">
              {community.description}
            </p>
          )}

          {links.length > 0 && (
            <div className="mt-3 space-y-1.5">
              {links.map((l) => (
                <a
                  key={l.url}
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm text-fg hover:text-link"
                >
                  <Link2 size={16} aria-hidden className="shrink-0 text-fg-subtle" />
                  <span>{l.emoji ? `${l.emoji} ` : ''}{l.label}</span>
                </a>
              ))}
            </div>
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
