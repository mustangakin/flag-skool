import Image from 'next/image'
import Link from 'next/link'
import { BRAND_NAME } from '@/lib/seo'

/** Shield cut from the crest: the mark at small sizes (headers, rail, favicon). */
export const BRAND_SHIELD_SRC = '/brand/shield.png'
/** Full crest with laurels, ribbon and tagline: only where it has room to read. */
export const BRAND_CREST_SRC = '/brand/crest.png'
const CREST_SIZE = { width: 560, height: 577 }

type BrandMarkProps = {
  href?: string
  /** Glyph only (the community rail); the wordmark is still read by screen readers. */
  compact?: boolean
  className?: string
}

/** The crest's shield. Decorative, sized by the parent via `className`. */
export function BrandGlyph({ className = 'size-6' }: { className?: string }) {
  return (
    <Image
      src={BRAND_SHIELD_SRC}
      alt=""
      aria-hidden
      width={192}
      height={192}
      className={`shrink-0 object-contain ${className}`}
    />
  )
}

/** The full Flag Skool crest. Carries the name, so it's labelled unless `decorative`. */
export function BrandCrest({
  className = 'h-28 w-auto',
  decorative = false,
  priority = false,
}: {
  className?: string
  decorative?: boolean
  priority?: boolean
}) {
  return (
    <Image
      src={BRAND_CREST_SRC}
      alt={decorative ? '' : BRAND_NAME}
      aria-hidden={decorative || undefined}
      width={CREST_SIZE.width}
      height={CREST_SIZE.height}
      priority={priority}
      className={`shrink-0 object-contain ${className}`}
    />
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
      <BrandGlyph className="size-7" />
      {!compact && <span className="whitespace-nowrap font-display text-[1.0625rem] leading-none text-fg">{BRAND_NAME}</span>}
    </Link>
  )
}
