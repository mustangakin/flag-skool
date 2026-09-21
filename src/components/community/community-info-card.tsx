import type { ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import type { Community } from '@prisma/client'
import { Card } from '@/components/ui/card'
import { Avatar } from '@/components/ui/avatar'
import type { CommunityStats } from '@/lib/community'
import { BRAND_HOST } from '@/lib/app-url'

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
      <p className="text-base font-bold text-fg">{value.toLocaleString()}</p>
      <p className="text-xs text-fg-subtle">{label}</p>
    </div>
  )
}

/**
 * Display host for community URLs ("flagskool.com/{slug}"), read from
 * NEXT_PUBLIC_APP_URL so it follows whichever domain prod is served on (#12).
 * Falls back to BRAND_HOST so the line never renders empty.
 */
export function displayHost(appUrl: string | undefined = process.env.NEXT_PUBLIC_APP_URL): string {
  if (!appUrl) return BRAND_HOST
  try {
    return new URL(appUrl).host.replace(/^www\./, '') || BRAND_HOST
  } catch {
    return BRAND_HOST
  }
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
        <div className="relative aspect-[16/9] w-full bg-surface-2">
          {cover ? (
            <Image src={cover} alt={community.name} fill className="object-cover" sizes="320px" />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-accent/30 to-surface-2" />
          )}
        </div>

        <div className="p-4">
          <h2 className="text-base font-bold text-fg">{community.name}</h2>
          <p className="text-xs text-fg-subtle">{displayHost()}/{community.slug}</p>
          {community.description && (
            <p className="mt-2.5 line-clamp-4 text-sm leading-relaxed text-fg-muted">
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
                  className="flex items-center gap-2 text-sm text-link hover:underline"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="size-4 shrink-0 text-fg-subtle">
                    <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <span>{l.emoji ? `${l.emoji} ` : ''}{l.label}</span>
                </a>
              ))}
            </div>
          )}

          <div className="mt-4 grid grid-cols-3 divide-x divide-border border-y border-border py-3">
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
              className="mt-4 flex h-10 items-center justify-center rounded-lg border border-border-strong text-sm font-semibold text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
            >
              SETTINGS
            </Link>
          )}
        </div>
      </Card>

      {showPoweredBy && (
        <p className="text-center text-xs text-fg-subtle">
          Powered by <span className="font-semibold text-fg-muted">Flag Skool</span>
        </p>
      )}
    </div>
  )
}
