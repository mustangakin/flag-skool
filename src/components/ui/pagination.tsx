import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { pageItems } from '@/lib/pagination'

type PaginationProps = {
  page: number
  totalPages: number
  /** URL for a page number. Page links are real links: back button, refresh and sharing work. */
  hrefFor: (page: number) => string
  label?: string
}

const itemBase =
  'inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-card px-2.5 text-sm font-medium ' +
  'transition-colors duration-120 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
const idle = `${itemBase} text-fg-muted hover:bg-surface-2 hover:text-fg`
const current = `${itemBase} bg-accent text-accent-fg`
const disabled = `${itemBase} pointer-events-none text-fg-subtle opacity-50`

/** Numbered pager: ‹ Prev 1 2 3 … 14 Next ›. Renders nothing for a single page. */
export function Pagination({ page, totalPages, hrefFor, label = 'Pagination' }: PaginationProps) {
  if (totalPages <= 1) return null

  return (
    <nav aria-label={label} className="flex flex-wrap items-center justify-center gap-1">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className={idle} rel="prev">
          <ChevronLeft size={16} aria-hidden />
          Prev
        </Link>
      ) : (
        <span className={disabled} aria-disabled="true">
          <ChevronLeft size={16} aria-hidden />
          Prev
        </span>
      )}

      {pageItems(page, totalPages).map((item, i) =>
        item === 'gap' ? (
          <span key={`gap-${i}`} className="px-1 text-sm text-fg-subtle" aria-hidden>
            …
          </span>
        ) : item === page ? (
          <span key={item} className={current} aria-current="page">
            {item}
          </span>
        ) : (
          <Link key={item} href={hrefFor(item)} className={idle} aria-label={`Page ${item}`}>
            {item}
          </Link>
        ),
      )}

      {page < totalPages ? (
        <Link href={hrefFor(page + 1)} className={idle} rel="next">
          Next
          <ChevronRight size={16} aria-hidden />
        </Link>
      ) : (
        <span className={disabled} aria-disabled="true">
          Next
          <ChevronRight size={16} aria-hidden />
        </span>
      )}
    </nav>
  )
}
