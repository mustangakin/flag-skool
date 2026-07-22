import Link from 'next/link'
import { logout } from '@/actions/auth'
import { Button } from '@/components/ui/button'

const NAV_LINKS = [
  { href: '/admin', label: 'Overview', icon: '◈' },
  { href: '/admin/courses', label: 'Courses', icon: '▤' },
  { href: '/admin/events', label: 'Events', icon: '◇' },
  { href: '/admin/revenue', label: 'Revenue', icon: '◎' },
] as const

export function AdminSidebar() {
  return (
    <aside className="flex h-full w-60 flex-col border-r border-border bg-bg px-4 py-6">
      {/* Logo */}
      <Link href="/admin" className="mb-8 flex items-center gap-2 px-2">
        <span className="size-6 rounded-md bg-accent" />
        <span className="text-sm font-bold tracking-tight text-fg">Flag School</span>
        <span className="ml-auto rounded bg-surface-2 px-1.5 py-0.5 text-xs text-fg-muted">
          Admin
        </span>
      </Link>

      {/* Nav */}
      <nav className="flex flex-1 flex-col gap-0.5" aria-label="Admin navigation">
        {NAV_LINKS.map(({ href, label, icon }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <span className="text-base leading-none">{icon}</span>
            {label}
          </Link>
        ))}
      </nav>

      {/* Footer */}
      <div className="mt-4 border-t border-border pt-4">
        <Link
          href="/"
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-fg-subtle transition-colors hover:text-fg-muted"
        >
          ← Back to site
        </Link>
        <form action={logout} className="mt-1">
          <Button variant="ghost" size="sm" type="submit" className="w-full justify-start px-3 text-fg-subtle hover:text-fg">
            Sign out
          </Button>
        </form>
      </div>
    </aside>
  )
}
