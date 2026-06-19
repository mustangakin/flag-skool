import Link from 'next/link'
import { logout } from '@/actions/auth'
import { Button } from '@/components/ui/button'

const NAV_LINKS = [
  { href: '/admin', label: 'Overview', icon: '◈' },
  { href: '/admin/courses', label: 'Courses', icon: '▤' },
  { href: '/admin/students', label: 'Students', icon: '◉' },
  { href: '/admin/revenue', label: 'Revenue', icon: '◎' },
] as const

export function AdminSidebar() {
  return (
    <aside className="flex h-full w-60 flex-col border-r border-stone-800 bg-stone-950 px-4 py-6">
      {/* Logo */}
      <Link href="/admin" className="mb-8 flex items-center gap-2 px-2">
        <span className="size-6 rounded-md bg-amber-400" />
        <span className="text-sm font-bold tracking-tight text-white">Flag School</span>
        <span className="ml-auto rounded bg-stone-800 px-1.5 py-0.5 text-xs text-stone-400">
          Admin
        </span>
      </Link>

      {/* Nav */}
      <nav className="flex flex-1 flex-col gap-0.5" aria-label="Admin navigation">
        {NAV_LINKS.map(({ href, label, icon }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-stone-400 transition-colors hover:bg-stone-800 hover:text-white"
          >
            <span className="text-base leading-none">{icon}</span>
            {label}
          </Link>
        ))}
      </nav>

      {/* Footer */}
      <div className="mt-4 border-t border-stone-800 pt-4">
        <Link
          href="/"
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-stone-500 transition-colors hover:text-stone-300"
        >
          ← Back to site
        </Link>
        <form action={logout} className="mt-1">
          <Button variant="ghost" size="sm" type="submit" className="w-full justify-start px-3 text-stone-500 hover:text-white">
            Sign out
          </Button>
        </form>
      </div>
    </aside>
  )
}
