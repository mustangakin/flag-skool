'use client'

import Link from 'next/link'
import type { LucideIcon } from 'lucide-react'
import { BookOpen, LogOut, Plus, Settings, Shield, User } from 'lucide-react'
import { logout } from '@/actions/auth'
import { Avatar } from '@/components/ui/avatar'
import { Dropdown, useDropdownClose } from '@/components/ui/dropdown'

export type AccountMenuUser = {
  id?: string
  name: string
  handle: string | null
  avatarUrl: string | null
  level: number
}

type AccountMenuProps = {
  user: AccountMenuUser
  /** Community admin link, when the viewer administers the current community. */
  adminHref?: string
  /** Show "Create a community" in the menu (used on phones, where the header button hides). */
  showCreate?: boolean
}

const itemClasses =
  'flex min-h-10 w-full items-center gap-2.5 rounded-md px-3 text-left text-sm text-fg transition-colors hover:bg-surface-2'

/** A menu row that navigates AND closes the panel on click. */
function MenuLink({ href, icon: Icon, children }: { href: string; icon: LucideIcon; children: React.ReactNode }) {
  const close = useDropdownClose()
  return (
    <Link href={href} onClick={close} className={itemClasses}>
      <Icon size={16} aria-hidden className="text-fg-subtle" />
      {children}
    </Link>
  )
}

/** Avatar button + account dropdown shared by the site header and the community header. */
export function AccountMenu({ user, adminHref, showCreate = false }: AccountMenuProps) {
  const profileHref = user.handle ? `/u/${user.handle}` : user.id ? `/u/${user.id}` : null

  return (
    <Dropdown
      label="Account menu"
      trigger={<Avatar src={user.avatarUrl} name={user.name} size="sm" level={user.level} />}
    >
      <div className="px-3 pb-2 pt-2.5">
        <p className="truncate text-sm font-semibold text-fg">{user.name}</p>
        {user.handle && <p className="truncate text-sm text-fg-subtle">@{user.handle}</p>}
      </div>
      <div className="border-t border-border py-1">
        {profileHref && (
          <MenuLink href={profileHref} icon={User}>
            Profile
          </MenuLink>
        )}
        <MenuLink href="/dashboard" icon={BookOpen}>
          My courses
        </MenuLink>
        <MenuLink href="/settings/profile" icon={Settings}>
          Settings
        </MenuLink>
        {adminHref && (
          <MenuLink href={adminHref} icon={Shield}>
            Admin
          </MenuLink>
        )}
        {showCreate && (
          <span className="sm:hidden">
            <MenuLink href="/create" icon={Plus}>
              Create a community
            </MenuLink>
          </span>
        )}
      </div>
      <form action={logout} className="border-t border-border pt-1">
        <button type="submit" className={itemClasses}>
          <LogOut size={16} aria-hidden className="text-fg-subtle" />
          Sign out
        </button>
      </form>
    </Dropdown>
  )
}
