import Link from 'next/link'
import { BrandMark } from '@/components/layout/brand-mark'
import { PARENT_COMPANY } from '@/lib/seo'

const FOOTER_LINKS = [
  { href: '/about', label: 'About' },
  { href: '/discover', label: 'Discover communities' },
  { href: '/create', label: 'Start a community' },
] as const

/** One quiet row: lockup, links, legal line. */
export function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-col gap-2">
          <BrandMark />
          <p className="text-sm text-fg-subtle">The online school and paid community platform for Africa.</p>
        </div>
        <div className="flex flex-col gap-3 sm:items-end">
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {FOOTER_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className="text-fg-muted transition-colors hover:text-fg">
                {link.label}
              </Link>
            ))}
          </nav>
          <p className="text-caption text-fg-subtle">
            © {new Date().getFullYear()} {PARENT_COMPANY}
          </p>
        </div>
      </div>
    </footer>
  )
}
