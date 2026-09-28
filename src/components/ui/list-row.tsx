import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

type ListRowProps = {
  /** Leading visual: avatar, icon, date block, thumbnail. */
  leading?: ReactNode
  title: ReactNode
  meta?: ReactNode
  /** Trailing content: a count, a button, a badge. */
  trailing?: ReactNode
  /** Makes the whole row a tap target and shows a chevron. */
  href?: string
  className?: string
}

/**
 * The primary unit for lessons, members, notifications and settings: a full-width
 * row (min 56px), not a card. Stack rows inside a `divide-y divide-border` list.
 */
export function ListRow({ leading, title, meta, trailing, href, className = '' }: ListRowProps) {
  const body = (
    <>
      {leading && <span className="shrink-0">{leading}</span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-fg">{title}</span>
        {meta && <span className="mt-0.5 block truncate text-sm text-fg-muted">{meta}</span>}
      </span>
      {trailing && <span className="shrink-0">{trailing}</span>}
      {href && <ChevronRight size={16} aria-hidden className="shrink-0 text-fg-subtle" />}
    </>
  )

  const classes = `flex min-h-14 items-center gap-3 px-4 py-2.5 ${className}`.trim()

  if (href) {
    return (
      <Link href={href} className={`${classes} transition-colors hover:bg-surface-2`}>
        {body}
      </Link>
    )
  }
  return <div className={classes}>{body}</div>
}
