import { Link2, MapPin } from 'lucide-react'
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
  // Zoom and Meet keep their own marks; generic kinds use the app's line icons.
  if (kind === 'address') return <MapPin aria-hidden className={`${className} text-fg-muted`} />
  return <Link2 aria-hidden className={`${className} text-fg-muted`} />
}
