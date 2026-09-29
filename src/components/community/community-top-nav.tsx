'use client'

import { useState } from 'react'
import Link from 'next/link'
import { MessageCircle, Search } from 'lucide-react'
import { AccountMenu } from '@/components/layout/account-menu'
import { Modal } from '@/components/ui/modal'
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

const iconButtonClasses =
  'grid size-10 place-items-center rounded-full text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg'

/** Phones: search lives behind an icon and opens as a sheet. */
function MobileSearch({ slug }: { slug: string }) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <button type="button" aria-label="Search" onClick={() => setIsOpen(true)} className={`${iconButtonClasses} md:hidden`}>
        <Search aria-hidden />
      </button>
      <Modal open={isOpen} onClose={() => setIsOpen(false)} title="Search" className="sm:max-w-xl">
        <div className="min-h-[50dvh] p-4">
          <SearchBar slug={slug} autoFocus onNavigate={() => setIsOpen(false)} />
        </div>
      </Modal>
    </>
  )
}

export function CommunityTopNav({ user, community, memberCommunities }: CommunityTopNavProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <CommunitySwitcher current={community} communities={memberCommunities} />

        <div className="hidden flex-1 justify-center md:flex">
          <div className="w-full max-w-md">
            <SearchBar slug={community.slug} />
          </div>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          <MobileSearch slug={community.slug} />
          <Link href={`/${community.slug}/chat`} aria-label="Chats" className={iconButtonClasses}>
            <MessageCircle aria-hidden />
          </Link>
          <NotificationsBell slug={community.slug} />
          <span className="ml-1.5">
            <AccountMenu
              user={user}
              adminHref={user.isAdmin ? `/${community.slug}/community?settings=dashboard` : undefined}
            />
          </span>
        </div>
      </div>
    </header>
  )
}
