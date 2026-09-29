/**
 * Search/share metadata shared by the root layout, public pages, robots,
 * sitemap, OG images and JSON-LD. One place for the brand so titles never
 * drift back to "Flag Skool" (flagschool.com is not ours — see app-url.ts).
 */
export const BRAND_NAME = 'Flag Skool'
export const PARENT_COMPANY = 'Flagwares'

export const BRAND_TAGLINE = 'Build a paid community & online school — built for Africa'

export const DEFAULT_DESCRIPTION =
  'Flag Skool is the online school and paid community platform for African creators. Run an AI community, sell courses online in Nigeria, and get paid in naira with Paystack. 14-day free trial.'

/** Site-wide share card, served by src/app/opengraph-image.tsx. */
const DEFAULT_OG_IMAGE = {
  url: '/opengraph-image',
  width: 1200,
  height: 630,
  alt: `${BRAND_NAME} — online school & paid community platform for Africa`,
}

/**
 * Next replaces (not merges) `openGraph` when a page sets it — including the
 * inherited image — so every page that customises OG spreads this. A segment's
 * own opengraph-image file (e.g. a community's) still takes precedence.
 */
export const BASE_OPEN_GRAPH = {
  siteName: BRAND_NAME,
  type: 'website',
  locale: 'en_NG',
  images: DEFAULT_OG_IMAGE,
} as const

export const SEO_KEYWORDS = [
  'Flag Skool',
  'Skool alternative Africa',
  'Skool alternative Nigeria',
  'paid community platform Nigeria',
  'online community platform Africa',
  'sell courses online Nigeria',
  'online course platform Paystack',
  'online school',
  'platform to learn AI',
  'AI community platform',
  'learn AI in Nigeria',
] as const

/** Google shows roughly 155–160 characters of a description. */
const DESCRIPTION_MAX = 155

/**
 * Turn free-form community text into a meta description: plain text, single
 * spaced, cut on a word boundary. Falls back when there is nothing usable.
 */
export function metaDescription(text: string | null | undefined, fallback: string): string {
  const plain = (text ?? '')
    .replace(/[*_#>`~[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!plain) return fallback
  if (plain.length <= DESCRIPTION_MAX) return plain

  const cut = plain.slice(0, DESCRIPTION_MAX - 1)
  const lastSpace = cut.lastIndexOf(' ')
  const trimmed = (lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:–—-]+$/, '')
  return `${trimmed}…`
}

/** JSON for a `<script type="application/ld+json">`, with `<` escaped so it can't break out of the tag. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}
