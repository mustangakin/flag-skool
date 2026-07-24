'use client'

import Link from 'next/link'
import { logout } from '@/actions/auth'
import { Avatar } from '@/components/ui/avatar'
import { Dropdown } from '@/components/ui/dropdown'
import { NotificationsBell } from '@/components/community/notifications-bell'
import { SearchBar } from '@/components/community/search-bar'

export type TopNavUser = {
  name: string
  handle: string | null
  avatarUrl: string | null
  level: number
  isAdmin: boolean
}

export type TopNavCommunity = {
  name: string
  slug: string
}

type CommunityTopNavProps = {
  user: TopNavUser
  community: TopNavCommunity
}

function IconChat() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="size-5">
      <path d="M21 11.5a8.38 8.38 0 0 1-8.5 8.5 8.5 8.5 0 0 1-3.9-.9L3 21l1.9-5.6A8.5 8.5 0 1 1 21 11.5Z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function CommunityTopNav({ user, community }: CommunityTopNavProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        {/* Community identity + switcher */}
        <Dropdown
          align="left"
          label="Switch community"
          trigger={
            <span className="flex shrink-0 items-center gap-2 rounded-lg py-1 pr-1.5 hover:bg-surface-2">
              <span className="grid size-8 place-items-center rounded-lg bg-accent text-sm font-bold text-accent-fg">
                {community.name.slice(0, 2).toUpperCase()}
              </span>
              <span className="hidden max-w-[14rem] truncate text-[0.95rem] font-semibold text-fg sm:inline">
                {community.name}
              </span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-4 shrink-0 text-fg-subtle">
                <path d="m8 9 4-4 4 4M16 15l-4 4-4-4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          }
        >
          <div className="px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-fg-subtle">Your community</p>
            <p className="mt-1 text-sm font-semibold text-fg">{community.name}</p>
          </div>
          <div className="border-t border-border px-4 py-3">
            <p className="text-sm text-fg-subtle">Discover more communities</p>
            <p className="mt-0.5 text-xs text-fg-subtle">Coming soon</p>
          </div>
        </Dropdown>

        {/* Wide centered search */}
        <div className="hidden flex-1 justify-center md:flex">
          <div className="w-full max-w-xl">
            <SearchBar />
          </div>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          <Link href={`/${community.slug}/chat`} aria-label="Chats" className="grid size-10 place-items-center rounded-full text-fg-muted hover:bg-surface-2 hover:text-fg">
            <IconChat />
          </Link>
          <NotificationsBell />

          <Dropdown
            label="Account menu"
            trigger={<Avatar src={user.avatarUrl} name={user.name} size="sm" level={user.level} />}
          >
            <div className="px-4 py-3">
              <p className="text-sm font-semibold text-fg">{user.name}</p>
              {user.handle && <p className="text-xs text-fg-subtle">@{user.handle}</p>}
            </div>
            <div className="border-t border-border py-1">
              {user.handle && (
                <Link href={`/u/${user.handle}`} className="block px-4 py-2.5 text-sm text-fg hover:bg-surface-2">
                  Profile
                </Link>
              )}
              <Link href="/settings/profile" className="block px-4 py-2.5 text-sm text-fg hover:bg-surface-2">
                Settings
              </Link>
              {user.isAdmin && (
                <Link
                  href={`/${community.slug}/community?settings=dashboard`}
                  className="block px-4 py-2.5 text-sm text-fg hover:bg-surface-2"
                >
                  Admin
                </Link>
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
