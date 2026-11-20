import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { BRAND_NAME, BRAND_TAGLINE } from '@/lib/seo'

// Satori can't fetch relative URLs, so the crest's shield is inlined as a data URI.
// A static process.cwd() join keeps the file in Vercel's output trace.
let shieldDataUri: string | undefined
function brandShieldDataUri(): string {
  shieldDataUri ??= `data:image/png;base64,${readFileSync(join(process.cwd(), 'public/brand/shield.png')).toString('base64')}`
  return shieldDataUri
}

/** Share-card size used by every opengraph-image/twitter-image route. */
export const OG_SIZE = { width: 1200, height: 630 }

// Light-theme brand tokens from globals.css (ImageResponse can't read CSS vars).
const OG_COLORS = {
  bg: '#f7f4ee',
  fg: '#111111',
  muted: '#5c5c5c',
  accent: '#dc2626',
  border: '#e5e1d8',
}

type OgCardProps = {
  title: string
  subtitle?: string
  /** Remote cover image; drawn full-bleed behind a dark scrim when present. */
  coverUrl?: string | null
}

/** JSX for `new ImageResponse(...)` — flexbox-only, inline styles (Satori). */
export function OgCard({ title, subtitle = BRAND_TAGLINE, coverUrl }: OgCardProps) {
  const onCover = Boolean(coverUrl)
  const fg = onCover ? '#ffffff' : OG_COLORS.fg
  const muted = onCover ? 'rgba(255,255,255,0.85)' : OG_COLORS.muted

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        position: 'relative',
        background: OG_COLORS.bg,
        fontFamily: 'sans-serif',
      }}
    >
      {coverUrl && (
        // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
        <img
          src={coverUrl}
          width={OG_SIZE.width}
          height={OG_SIZE.height}
          style={{ position: 'absolute', inset: 0, objectFit: 'cover' }}
        />
      )}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          background: onCover
            ? 'linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.78) 100%)'
            : 'radial-gradient(ellipse at top left, rgba(220,38,38,0.16), transparent 60%)',
        }}
      />
      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: '100%',
          padding: '64px 72px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img src={brandShieldDataUri()} width={72} height={72} />
          <div style={{ display: 'flex', fontSize: 34, fontWeight: 800, color: fg, letterSpacing: -1 }}>
            {BRAND_NAME}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div
            style={{
              display: 'flex',
              fontSize: title.length > 40 ? 64 : 80,
              fontWeight: 800,
              lineHeight: 1.05,
              letterSpacing: -2,
              color: fg,
              maxWidth: 1000,
            }}
          >
            {title}
          </div>
          <div style={{ display: 'flex', fontSize: 30, lineHeight: 1.35, color: muted, maxWidth: 960 }}>
            {subtitle}
          </div>
        </div>

        <div style={{ display: 'flex', fontSize: 24, fontWeight: 600, color: onCover ? muted : OG_COLORS.accent }}>
          flagskool.com
        </div>
      </div>
    </div>
  )
}
