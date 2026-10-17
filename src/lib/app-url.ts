import { safeRedirectPath } from './safe-redirect'

/**
 * The production domain. Also the display fallback when NEXT_PUBLIC_APP_URL is
 * unset, so a community URL line never renders empty.
 *
 * Note: flagskool.com, with a K — flagschool.com is parked for sale by a third
 * party and is not ours.
 */
export const BRAND_HOST = 'flagskool.com'

/** `next dev` serves on 3000 unless the port is taken. */
const DEV_ORIGIN = 'http://localhost:3000'

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]'])

/** Whether a configured origin points at the local machine. */
function isLocalOrigin(url: string): boolean {
  try {
    return LOCAL_HOSTNAMES.has(new URL(url).hostname)
  } catch {
    return false
  }
}

/**
 * Absolute origin the app is served from, never with a trailing slash.
 *
 * Every caller must go through here rather than reading the env var directly:
 * the fallbacks previously drifted (3000 in the Paystack callbacks, 3001 in the
 * metadata routes), which pointed dev payments at a different port than the one
 * serving the app.
 *
 * Order: NEXT_PUBLIC_APP_URL (inlined at build, so a change needs a redeploy),
 * then Vercel's own system variables, then the local dev origin. The Vercel step
 * matters: production once shipped without NEXT_PUBLIC_APP_URL and every
 * absolute URL (robots.txt, metadata, Paystack callbacks) pointed at localhost.
 */
export function appUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, '')
  const productionHost = process.env.VERCEL_ENV === 'production' ? process.env.VERCEL_PROJECT_PRODUCTION_URL : undefined
  const vercelHost = productionHost || process.env.VERCEL_URL

  // A localhost value is always wrong on a deployment, and it is the specific
  // misconfiguration production shipped with: Paystack callbacks, robots.txt and
  // metadata all pointed at the tester's own machine. Prefer Vercel's own host
  // over a configured localhost rather than trusting the env var blindly.
  if (configured && !(vercelHost && isLocalOrigin(configured))) return configured

  if (vercelHost) return `https://${vercelHost}`

  return DEV_ORIGIN
}

/**
 * Where a Supabase auth email (confirm signup, reset password) sends the user:
 * /auth/confirm swaps the link's code for a session, then continues to `next`.
 * Off-site destinations fall back to Discover.
 */
export function authConfirmUrl(next: unknown): string {
  return `${appUrl()}/auth/confirm?next=${encodeURIComponent(safeRedirectPath(next))}`
}

/**
 * Host shown in a community's URL line ("flagskool.com/{slug}"). Members never
 * see a localhost address: in dev, and for anything unparseable, it shows the
 * brand domain the community will live on.
 */
export function displayHost(url: string = appUrl()): string {
  try {
    const { host, hostname } = new URL(url)
    if (LOCAL_HOSTNAMES.has(hostname)) return BRAND_HOST
    return host.replace(/^www\./, '') || BRAND_HOST
  } catch {
    return BRAND_HOST
  }
}
