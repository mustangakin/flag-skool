/**
 * Profile onboarding for new accounts. Kept dependency-free so the Edge
 * middleware can import it.
 *
 * A new account carries `profile_incomplete: true` in its Supabase
 * user_metadata until it saves a profile with at least one social link; then
 * it is set to `false`. Accounts created before onboarding existed have no key
 * and are never gated.
 */
export const PROFILE_INCOMPLETE_KEY = 'profile_incomplete'

export const ONBOARDING_PATH = '/settings/profile'

/** Paths an onboarding member may still reach: the profile page, auth flows and APIs. */
const EXEMPT_PREFIXES = [ONBOARDING_PATH, '/auth', '/api', '/login', '/signup', '/oauth', '/mcp']

export function needsOnboarding(metadata: Record<string, unknown> | undefined | null): boolean {
  return metadata?.[PROFILE_INCOMPLETE_KEY] === true
}

export function isOnboardingExempt(path: string): boolean {
  return EXEMPT_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
}
