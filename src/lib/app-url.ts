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

/**
 * Absolute origin the app is served from, never with a trailing slash.
 *
 * Every caller must go through here rather than reading the env var directly:
 * the fallbacks previously drifted (3000 in the Paystack callbacks, 3001 in the
 * metadata routes), which pointed dev payments at a different port than the one
 * serving the app.
 *
 * NEXT_PUBLIC_* is inlined at build time, so a change in Vercel needs a redeploy.
 */
export function appUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL
  if (!configured) return DEV_ORIGIN
  return configured.replace(/\/+$/, '') || DEV_ORIGIN
}
