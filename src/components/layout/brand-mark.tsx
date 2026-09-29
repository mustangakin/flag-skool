import Link from 'next/link'
import { BRAND_NAME } from '@/lib/seo'

type BrandMarkProps = {
  href?: string
  /** Glyph only (the community rail); the wordmark is still read by screen readers. */
  compact?: boolean
  className?: string
}

/** The flag glyph: a pennant cut from the brand square. Decorative, sized by the parent. */
export function BrandGlyph({ className = 'size-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={`shrink-0 ${className}`}>
      <rect width="24" height="24" rx="6" fill="var(--app-accent)" />
      <path d="M8 5.5v13" stroke="var(--app-accent-fg)" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M8.9 6.2h7.6l-2.1 3.1 2.1 3.1H8.9z" fill="var(--app-accent-fg)" />
    </svg>
  )
}

/** The one Flag Skool lockup, used by every header. */
export function BrandMark({ href = '/', compact = false, className = '' }: BrandMarkProps) {
  return (
    <Link
      href={href}
      aria-label={compact ? BRAND_NAME : undefined}
      className={`inline-flex items-center gap-2 rounded-md ${className}`.trim()}
    >
      <BrandGlyph />
      {!compact && <span className="whitespace-nowrap font-display text-[1.0625rem] leading-none text-fg">{BRAND_NAME}</span>}
    </Link>
  )
}
