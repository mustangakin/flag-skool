'use client'

import { useEffect, useState } from 'react'
import { getCommunityDashboard, type DashboardStats } from '@/actions/admin/dashboard'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { CommunitySettings } from '../types'

function greeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

function naira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString('en-NG', { maximumFractionDigits: 0 })}`
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="bg-surface p-4">
      <dt className="text-caption text-fg-muted">{label}</dt>
      <dd className="stat mt-1 text-title-lg text-fg">{value}</dd>
      {hint && <dd className="mt-0.5 text-caption text-fg-subtle">{hint}</dd>}
    </div>
  )
}

/** Stats on one hairline grid (gap-px over bg-border), not a wall of cards. */
function TileGrid({ children }: { children: React.ReactNode }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-border bg-border">{children}</dl>
  )
}

export function DashboardTab({ community }: { community: CommunitySettings }) {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [origin] = useState(() => (typeof window !== 'undefined' ? window.location.origin : ''))

  useEffect(() => {
    let active = true
    getCommunityDashboard().then((res) => {
      if (!active) return
      if (res.success) setStats(res.value)
      else setError(res.error)
    })
    return () => {
      active = false
    }
  }, [])

  const shareUrl = origin ? `${origin}/${community.slug}` : `/${community.slug}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  if (error) return <p role="alert" className="text-sm text-danger">{error}</p>
  if (!stats) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-title-md text-fg">
          {greeting()}, {stats.adminName}
        </h2>
        <p className="mt-1 text-sm text-fg-muted">Here&apos;s how {community.name} is doing.</p>
      </div>

      <section>
        <h3 className="mb-2.5 text-sm font-semibold text-fg-muted">Overview</h3>
        <TileGrid>
          <Tile label="Members" value={stats.memberCount.toLocaleString()} />
          <Tile label="Online now" value={stats.onlineCount.toLocaleString()} hint="Active in the last 5 minutes" />
          <Tile label="Owner & admins" value={stats.adminCount.toLocaleString()} />
          <Tile
            label="Total revenue"
            value={stats.totalRevenueKobo === null ? '—' : naira(stats.totalRevenueKobo)}
            hint={stats.totalRevenueKobo === null ? 'Visible to the owner' : 'All successful payments'}
          />
        </TileGrid>
      </section>

      <section>
        <h3 className="mb-2.5 text-sm font-semibold text-fg-muted">Growth</h3>
        <TileGrid>
          <Tile label="New members today" value={stats.newMembersToday.toLocaleString()} />
          <Tile label="New members (7 days)" value={stats.newMembers7d.toLocaleString()} />
          <Tile label="New members (30 days)" value={stats.newMembers30d.toLocaleString()} />
          <Tile
            label="Revenue (30 days)"
            value={stats.revenue30dKobo === null ? '—' : naira(stats.revenue30dKobo)}
            hint={stats.revenue30dKobo === null ? 'Visible to the owner' : undefined}
          />
          <Tile label="Posts (30 days)" value={stats.posts30d.toLocaleString()} />
          <Tile label="Comments (30 days)" value={stats.comments30d.toLocaleString()} />
          <Tile label="Cancelled / expired" value={stats.cancelledCount.toLocaleString()} hint="Memberships no longer active" />
          <Tile label="Engagement" value={stats.memberCount > 0 ? `${Math.round(((stats.posts30d + stats.comments30d) / stats.memberCount) * 100) / 100}` : '—'} hint="Posts + comments per member (30d)" />
        </TileGrid>
      </section>

      <section className="rounded-card border border-border p-4">
        <p className="text-sm font-semibold text-fg">Grow your community</p>
        <p className="mt-0.5 text-sm text-fg-muted">Share your invite link to bring in new members.</p>
        <div className="mt-3 flex items-center gap-2">
          <div className="flex h-10 min-w-0 flex-1 items-center overflow-hidden rounded-lg border border-border bg-surface-2 px-3">
            <span className="truncate text-sm text-fg">{shareUrl}</span>
          </div>
          <Button size="sm" onClick={copy}>
            {copied ? 'Copied!' : 'Copy'}
          </Button>
        </div>
      </section>
    </div>
  )
}
