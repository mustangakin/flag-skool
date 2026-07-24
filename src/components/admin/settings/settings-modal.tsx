'use client'

import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import Image from 'next/image'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { SETTINGS_TABS, type CommunitySettings, type SettingsTabKey } from './types'
import { ComingSoonTab } from './tabs/coming-soon-tab'
import { GeneralTab } from './tabs/general-tab'
import { PricingTab } from './tabs/pricing-tab'
import { CommunityTab } from './tabs/community-tab'
import { PluginsTab } from './tabs/plugins-tab'
import { NotificationsTab } from './tabs/notifications-tab'
import { InviteTab } from './tabs/invite-tab'
import { DiscoveryTab } from './tabs/discovery-tab'
import { AffiliatesTab } from './tabs/affiliates-tab'
import { DashboardTab } from './tabs/dashboard-tab'

type SettingsModalProps = {
  community: CommunitySettings
  role: string | null // owner|admin|moderator|null
}

const VALID = new Set<string>(SETTINGS_TABS.map((t) => t.key))

export function SettingsModal({ community, role }: SettingsModalProps) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()

  const raw = params.get('settings')
  const open = raw !== null && role !== null
  const activeTab: SettingsTabKey = VALID.has(raw ?? '') ? (raw as SettingsTabKey) : 'general'

  function close() {
    const next = new URLSearchParams(params.toString())
    next.delete('settings')
    const qs = next.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }

  function goTab(key: SettingsTabKey) {
    const next = new URLSearchParams(params.toString())
    next.set('settings', key)
    router.replace(`${pathname}?${next.toString()}`, { scroll: false })
  }

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  if (!open || typeof document === 'undefined') return null

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-3 sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Community settings"
        className="flex h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-card border border-border bg-surface shadow-pop"
      >
        {/* header */}
        <header className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <CommunityIcon community={community} />
            <span className="font-bold text-fg">{community.name}</span>
          </div>
          <button
            type="button"
            aria-label="Close settings"
            onClick={close}
            className="grid size-8 place-items-center rounded-full text-fg-subtle hover:bg-surface-2 hover:text-fg"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-5">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-[180px_1fr] sm:grid-cols-[210px_1fr]">
          {/* left nav */}
          <nav className="overflow-y-auto border-r border-border p-3" aria-label="Settings sections">
            {SETTINGS_TABS.map((tab) => {
              const active = tab.key === activeTab
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => goTab(tab.key)}
                  aria-current={active ? 'page' : undefined}
                  className={`mb-0.5 flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors ${
                    active ? 'bg-accent text-accent-fg' : 'text-fg-muted hover:bg-surface-2 hover:text-fg'
                  }`}
                >
                  {tab.label}
                  {tab.badge && (
                    <span className="rounded bg-danger px-1.5 py-0.5 text-[0.6rem] font-bold text-white">
                      {tab.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>

          {/* content */}
          <div className="overflow-y-auto p-6">
            <TabContent tab={activeTab} community={community} />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function CommunityIcon({ community }: { community: CommunitySettings }) {
  if (community.iconPath) {
    return (
      <span className="relative block size-8 overflow-hidden rounded-lg">
        <Image src={community.iconPath} alt="" fill className="object-cover" sizes="32px" />
      </span>
    )
  }
  return (
    <span className="grid size-8 place-items-center rounded-lg bg-link text-sm font-bold text-white">
      {community.name.slice(0, 2).toUpperCase()}
    </span>
  )
}

// Every tab is implemented. Payouts/Billing are deliberate coming-soon stubs:
// they need the platform money layer (Stripe Connect / Paystack subaccounts).
function TabContent({ tab, community }: { tab: SettingsTabKey; community: CommunitySettings }) {
  if (tab === 'dashboard') return <DashboardTab community={community} />
  if (tab === 'general') return <GeneralTab community={community} />
  if (tab === 'pricing') return <PricingTab community={community} />
  if (tab === 'community') return <CommunityTab community={community} />
  if (tab === 'plugins') return <PluginsTab community={community} />
  if (tab === 'notifications') return <NotificationsTab community={community} />
  if (tab === 'invite') return <InviteTab />
  if (tab === 'discovery') return <DiscoveryTab community={community} />
  if (tab === 'affiliates') return <AffiliatesTab community={community} />
  if (tab === 'payouts') {
    return (
      <ComingSoonTab
        title="Payouts"
        description="Track your balance and cash out. Creator payouts arrive with the multi-community launch."
      />
    )
  }
  if (tab === 'billing') {
    return (
      <ComingSoonTab
        title="Billing"
        description="Manage your platform plan and payment method. Available with the multi-community launch."
      />
    )
  }
  return null
}
