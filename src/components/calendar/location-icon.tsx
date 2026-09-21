import type { LocationKind } from '@/lib/event-details'

/** Small brand-ish glyph for an event's location type (Zoom, Meet, link, address). */
export function LocationIcon({ kind, className = 'size-5' }: { kind: LocationKind; className?: string }) {
  if (kind === 'zoom') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden>
        <rect width="24" height="24" rx="5" fill="#2D8CFF" />
        <path d="M5 9a1.5 1.5 0 0 1 1.5-1.5h6A1.5 1.5 0 0 1 14 9v6a1.5 1.5 0 0 1-1.5 1.5h-6A1.5 1.5 0 0 1 5 15V9Zm10 1.6 3.2-2.2a.5.5 0 0 1 .8.4v6.4a.5.5 0 0 1-.8.4L15 13.4v-2.8Z" fill="#fff" />
      </svg>
    )
  }
  if (kind === 'meet') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden>
        <rect width="24" height="24" rx="5" fill="#fff" />
        <path d="M4 8.5 7.5 5H14v4.5H4v-1Z" fill="#EA4335" />
        <path d="M4 9.5h10V14H4z" fill="#FBBC04" />
        <path d="M4 14h10v5H7.5A3.5 3.5 0 0 1 4 15.5V14Z" fill="#34A853" />
        <path d="M14 9.5 20 6v12l-6-3.5v-5Z" fill="#00832D" />
        <path d="M4 8.5h3.5V19H6a2 2 0 0 1-2-2V8.5Z" fill="#4285F4" />
      </svg>
    )
  }
  if (kind === 'address') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className={`${className} text-fg-muted`} aria-hidden>
        <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" strokeLinejoin="round" />
        <circle cx="12" cy="9.5" r="2.5" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className={`${className} text-fg-muted`} aria-hidden>
      <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
