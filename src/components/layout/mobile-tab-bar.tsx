'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Ellipsis } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { ListRow } from '@/components/ui/list-row'
import { getVisibleTabs, isTabActive, type CommunityTab } from '@/components/community/community-tabs'

// Four sections plus "More" fit comfortably at 360px; five fit with no "More".
const MAX_PRIMARY = 4

// Phones favour learning and momentum: Leaderboards comes before Members here,
// while desktop tabs keep Skool's order.
const MOBILE_PRIORITY = ['community', 'classroom', 'calendar', 'leaderboards', 'members', 'about', 'map']

/** Split visible tabs into the bar's slots and the "More" sheet, by mobile priority. */
export function splitMobileTabs(tabs: CommunityTab[]): { primary: CommunityTab[]; overflow: CommunityTab[] } {
  const rank = (tab: CommunityTab) => {
    const i = MOBILE_PRIORITY.indexOf(tab.key)
    return i === -1 ? MOBILE_PRIORITY.length : i
  }
  const ordered = [...tabs].sort((a, b) => rank(a) - rank(b))
  if (ordered.length <= MAX_PRIMARY + 1) return { primary: ordered, overflow: [] }
  return { primary: ordered.slice(0, MAX_PRIMARY), overflow: ordered.slice(MAX_PRIMARY) }
}

/** The course page (lesson player) and course editor own the bottom of the screen. */
export function isImmersiveRoute(pathname: string, slug: string): boolean {
  const prefix = `/${slug}/classroom/`
  return pathname.startsWith(prefix) && pathname.length > prefix.length
}

type TabLinkProps = { tab: CommunityTab; href: string; active: boolean }

function TabLink({ tab, href, active }: TabLinkProps) {
  const Icon = tab.icon
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`flex flex-1 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium transition-colors ${
        active ? 'text-fg' : 'text-fg-subtle'
      }`}
    >
      <Icon size={22} aria-hidden strokeWidth={active ? 2 : 1.5} />
      {tab.label}
    </Link>
  )
}

/**
 * Bottom tab bar for phones (below md). Shows the first sections in priority
 * order; anything beyond goes into a "More" sheet. Respects admin-hidden tabs.
 */
export function MobileTabBar({ slug, hiddenKeys = [] }: { slug: string; hiddenKeys?: string[] }) {
  const pathname = usePathname()
  // The sheet is open only on the page it was opened from, so following a link
  // inside it closes it without an effect.
  const [openedOn, setOpenedOn] = useState<string | null>(null)
  const isMoreOpen = openedOn === pathname

  if (isImmersiveRoute(pathname, slug)) return null

  const { primary, overflow } = splitMobileTabs(getVisibleTabs(hiddenKeys))
  const hrefOf = (tab: CommunityTab) => `/${slug}/${tab.sub}`
  const isOverflowActive = overflow.some((tab) => isTabActive(pathname, hrefOf(tab)))

  return (
    <>
      {/* Keeps the last content clear of the fixed bar. */}
      <div aria-hidden className="h-20 md:hidden" />
      <nav
        aria-label="Community sections"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-bg/95 backdrop-blur-md md:hidden"
      >
        <div className="flex h-16">
          {primary.map((tab) => (
            <TabLink key={tab.key} tab={tab} href={hrefOf(tab)} active={isTabActive(pathname, hrefOf(tab))} />
          ))}
          {overflow.length > 0 && (
            <button
              type="button"
              onClick={() => setOpenedOn(pathname)}
              aria-haspopup="dialog"
              className={`flex flex-1 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium ${
                isOverflowActive ? 'text-fg' : 'text-fg-subtle'
              }`}
            >
              <Ellipsis size={22} aria-hidden />
              More
            </button>
          )}
        </div>
      </nav>

      <Modal open={isMoreOpen} onClose={() => setOpenedOn(null)} title="More sections">
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-border-strong sm:hidden" aria-hidden />
        <p className="px-4 pb-1 pt-3 text-title-sm font-semibold text-fg">More</p>
        <div className="divide-y divide-border pb-2">
          {overflow.map((tab) => {
            const Icon = tab.icon
            return (
              <ListRow
                key={tab.key}
                href={hrefOf(tab)}
                leading={<Icon size={20} aria-hidden className="text-fg-muted" />}
                title={tab.label}
              />
            )
          })}
        </div>
      </Modal>
    </>
  )
}
