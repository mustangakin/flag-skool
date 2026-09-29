import Link from 'next/link'
import { BrandMark } from '@/components/layout/brand-mark'
import { AccountMenu } from '@/components/layout/account-menu'
import { buttonClasses } from '@/components/ui/button-classes'
import type { NavUser } from '@/lib/nav-user'

const NAV_LINKS = [
  { href: '/discover', label: 'Discover' },
  { href: '/about', label: 'About' },
] as const

/**
 * The single platform header (landing, discover, about, create, dashboard,
 * public course pages). Community pages use CommunityTopNav instead.
 */
export function SiteHeader({ user }: { user: NavUser }) {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/90 backdrop-blur-md">
      <nav
        aria-label="Main navigation"
        className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6"
      >
        <BrandMark href={user ? '/discover' : '/'} />

        <div className="hidden items-center gap-5 sm:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm text-fg-muted transition-colors hover:text-fg"
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <>
              {/* Wrapper owns visibility: buttonClasses sets display, which would beat `hidden`. */}
              <span className="hidden sm:block">
                <Link href="/create" className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
                  Create a community
                </Link>
              </span>
              <AccountMenu user={user} showCreate />
            </>
          ) : (
            <>
              <Link href="/login" className={buttonClasses({ variant: 'ghost', size: 'sm' })}>
                Log in
              </Link>
              <Link href="/signup" className={buttonClasses({ variant: 'primary', size: 'sm' })}>
                Sign up
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  )
}
