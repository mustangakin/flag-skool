'use client'

import Link from 'next/link'
import { logout } from '@/actions/auth'
import { Avatar } from '@/components/ui/avatar'
import { Dropdown, useDropdownClose } from '@/components/ui/dropdown'
import { NotificationsBell } from '@/components/community/notifications-bell'
import { SearchBar } from '@/components/community/search-bar'
import { CommunitySwitcher } from '@/components/community/community-switcher'
import type { SwitcherCommunity } from '@/lib/community'

export type TopNavUser = {
  id: string
  name: string
  handle: string | null
  avatarUrl: string | null
  level: number
  isAdmin: boolean
}

export type TopNavCommunity = {
  name: string
  slug: string
  iconPath: string | null
}

type CommunityTopNavProps = {
  user: TopNavUser
  community: TopNavCommunity
  memberCommunities: SwitcherCommunity[]
}

/** A dropdown menu row that navigates AND closes the panel on click. */
function MenuLink({ href, children }: { href: string; children: React.ReactNode }) {
  const close = useDropdownClose()
  return (
    <Link href={href} onClick={close} className="block px-4 py-2.5 text-sm text-fg hover:bg-surface-2">
      {children}
    </Link>
  )
}

function IconChat() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="size-5">
      <path d="M21 11.5a8.38 8.38 0 0 1-8.5 8.5 8.5 8.5 0 0 1-3.9-.9L3 21l1.9-5.6A8.5 8.5 0 1 1 21 11.5Z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function CommunityTopNav({ user, community, memberCommunities }: CommunityTopNavProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        {/* Community identity + switcher */}
        <CommunitySwitcher current={community} communities={memberCommunities} />

        {/* Wide centered search */}
        <div className="hidden flex-1 justify-center md:flex">
          <div className="w-full max-w-xl">
            <SearchBar slug={community.slug} />
          </div>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          <Link href={`/${community.slug}/chat`} aria-label="Chats" className="grid size-10 place-items-center rounded-full text-fg-muted hover:bg-surface-2 hover:text-fg">
            <IconChat />
          </Link>
          <NotificationsBell slug={community.slug} />

          <Dropdown
            label="Account menu"
            trigger={<Avatar src={user.avatarUrl} name={user.name} size="sm" level={user.level} />}
          >
            <div className="px-4 py-3">
              <p className="text-sm font-semibold text-fg">{user.name}</p>
              {user.handle && <p className="text-xs text-fg-subtle">@{user.handle}</p>}
            </div>
            <div className="border-t border-border py-1">
              <MenuLink href={`/u/${user.handle ?? user.id}`}>Profile</MenuLink>
              <MenuLink href="/settings/profile">Settings</MenuLink>
              {user.isAdmin && (
                <MenuLink href={`/${community.slug}/community?settings=dashboard`}>Admin</MenuLink>
              )}
            </div>
            <form action={logout} className="border-t border-border">
              <button type="submit" className="block w-full px-4 py-2.5 text-left text-sm text-fg hover:bg-surface-2">
                Sign out
              </button>
            </form>
          </Dropdown>
        </div>
      </div>
    </header>
  )
}
