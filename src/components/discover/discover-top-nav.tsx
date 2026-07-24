'use client'

import Link from 'next/link'
import { logout } from '@/actions/auth'
import { Avatar } from '@/components/ui/avatar'
import { Dropdown } from '@/components/ui/dropdown'

export type DiscoverNavUser = {
  name: string
  handle: string | null
  avatarUrl: string | null
  level: number
} | null

/** Platform-level top nav for Discover / landing. Public when signed out. */
export function DiscoverTopNav({ user }: { user: DiscoverNavUser }) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/discover" className="text-xl font-extrabold tracking-tight text-fg">
          Flag<span className="text-accent">School</span>
        </Link>

        {user ? (
          <div className="flex items-center gap-2">
            <Link
              href="/create"
              className="hidden rounded-lg border border-border-strong px-3 py-2 text-sm font-semibold text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg sm:block"
            >
              Create a community
            </Link>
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
                <Link href="/create" className="block px-4 py-2.5 text-sm text-fg hover:bg-surface-2 sm:hidden">
                  Create a community
                </Link>
              </div>
              <form action={logout} className="border-t border-border">
                <button type="submit" className="block w-full px-4 py-2.5 text-left text-sm text-fg hover:bg-surface-2">
                  Sign out
                </button>
              </form>
            </Dropdown>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-lg px-3 py-2 text-sm font-semibold text-fg-muted transition-colors hover:text-fg"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover"
            >
              Sign up
            </Link>
          </div>
        )}
      </div>
    </header>
  )
}
