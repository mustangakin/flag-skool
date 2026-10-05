'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { SETTINGS_TABS, type CommunitySettings, type SettingsTabKey } from './types'
import { GeneralTab } from './tabs/general-tab'
import { PricingTab } from './tabs/pricing-tab'
import { CommunityTab } from './tabs/community-tab'
import { PluginsTab } from './tabs/plugins-tab'
import { NotificationsTab } from './tabs/notifications-tab'
import { InviteTab } from './tabs/invite-tab'
import { DiscoveryTab } from './tabs/discovery-tab'
import { AffiliatesTab } from './tabs/affiliates-tab'
import { DashboardTab } from './tabs/dashboard-tab'
import { PayoutsTab } from './tabs/payouts-tab'
import { BillingTab } from './tabs/billing-tab'
import { TeamTab } from './tabs/team-tab'
import { X } from 'lucide-react'
import { CommunityIcon } from '@/components/community/community-icon'
import { Tag } from './settings-ui'
import { can, type CommunityRole } from '@/lib/community-roles'

type SettingsModalProps = {
  community: CommunitySettings
  role: CommunityRole
}

export function SettingsModal({ community, role }: SettingsModalProps) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()

  const isOwner = can(role, 'manageMoney')
  const tabs = SETTINGS_TABS.filter((t) => isOwner || !t.ownerOnly)
  const raw = params.get('settings')
  const open = raw !== null && can(role, 'manage')
  const activeTab: SettingsTabKey = tabs.some((t) => t.key === raw) ? (raw as SettingsTabKey) : 'general'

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

  // False during SSR and hydration, true after: the portal must not render in either of the first two.
  const isClient = useSyncExternalStore(subscribeNoop, () => true, () => false)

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

  if (!open || !isClient) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 sm:items-center sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Community settings"
        className="flex h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl border border-border bg-surface shadow-modal sm:h-[88vh] sm:rounded-2xl"
      >
        {/* header */}
        <header className="flex items-center justify-between border-b border-border px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <CommunityIcon name={community.name} iconPath={community.iconPath} size={32} />
            <span className="truncate font-semibold text-fg">{community.name}</span>
          </div>
          <button
            type="button"
            aria-label="Close settings"
            onClick={close}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <X size={20} aria-hidden />
          </button>
        </header>

        <div className="flex min-h-0 flex-1 flex-col sm:grid sm:grid-cols-[210px_1fr]">
          {/* left nav */}
          <nav
            className="flex shrink-0 gap-1 overflow-x-auto border-b border-border p-2 scrollbar-none sm:block sm:overflow-y-auto sm:border-b-0 sm:border-r sm:p-3"
            aria-label="Settings sections"
          >
            {tabs.map((tab) => {
              const active = tab.key === activeTab
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => goTab(tab.key)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex h-9 shrink-0 items-center justify-between gap-2 whitespace-nowrap rounded-lg px-3 text-left text-sm transition-colors sm:mb-0.5 sm:w-full ${
                    active ? 'bg-surface-2 font-semibold text-fg' : 'text-fg-muted hover:bg-surface-2 hover:text-fg'
                  }`}
                >
                  {tab.label}
                  {tab.key === 'discovery' && (
                    <Tag tone={community.discoveryListed ? 'accent' : 'neutral'}>
                      {community.discoveryListed ? 'Listed' : 'Unlisted'}
                    </Tag>
                  )}
                </button>
              )
            })}
          </nav>

          {/* content */}
          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
            <TabContent tab={activeTab} community={community} role={role} />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function subscribeNoop() {
  return () => {}
}

// Every tab is implemented. Payouts/Billing are deliberate coming-soon stubs:
// they need the platform money layer (Stripe Connect / Paystack subaccounts).
function TabContent({
  tab,
  community,
  role,
}: {
  tab: SettingsTabKey
  community: CommunitySettings
  role: CommunityRole
}) {
  if (tab === 'dashboard') return <DashboardTab community={community} />
  if (tab === 'general') return <GeneralTab community={community} />
  if (tab === 'pricing') return <PricingTab community={community} />
  if (tab === 'community') return <CommunityTab community={community} />
  if (tab === 'plugins') return <PluginsTab community={community} />
  if (tab === 'notifications') return <NotificationsTab community={community} />
  if (tab === 'invite') return <InviteTab />
  if (tab === 'team') return <TeamTab community={community} role={role} />
  if (tab === 'discovery') return <DiscoveryTab community={community} />
  if (tab === 'affiliates') return <AffiliatesTab community={community} />
  if (tab === 'payouts') return <PayoutsTab community={community} />
  if (tab === 'billing') return <BillingTab community={community} />
  return null
}
