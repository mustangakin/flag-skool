import Link from 'next/link'

const FOOTER_LINKS = [
  { href: '/about', label: 'About' },
  { href: '/discover', label: 'Discover communities' },
  { href: '/create', label: 'Start a community' },
] as const

export function Footer() {
  return (
    <footer className="border-t border-border bg-bg px-6 py-10">
      <div className="mx-auto max-w-6xl flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
        <div className="text-center sm:text-left">
          <p className="text-sm font-semibold text-fg">Flag Skool</p>
          <p className="mt-0.5 text-xs text-fg-subtle">Online school &amp; paid community platform for Africa</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs font-medium">
          {FOOTER_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="text-fg-muted transition-colors hover:text-fg">
              {link.label}
            </Link>
          ))}
        </nav>
        <p className="text-xs text-fg-subtle">
          © {new Date().getFullYear()} Flagwares. All rights reserved.
        </p>
      </div>
    </footer>
  )
}
