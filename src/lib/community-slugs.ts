/**
 * First URL path segments that are app routes, NOT community slugs. The community
 * URL model is root-path (skool.com/{group}), so anything else at the root is a
 * community slug — unless it's one of these. Shared by `middleware.ts` (which sets
 * the x-community-slug header) and `getCurrentCommunity()` (which parses the slug
 * from the request), so the two never drift. Kept dependency-free so the Edge
 * middleware runtime can import it.
 */
export const NON_COMMUNITY_SEGMENTS = new Set([
  '',
  'api',
  '_next',
  'discover',
  'create',
  'settings',
  'login',
  'signup',
  'forgot-password',
  'reset-password',
  'auth',
  'u',
  'dashboard',
  'learn',
  'admin',
  'about',
  'onboarding',
  // OAuth consent for the MCP connector, and the MCP endpoint itself.
  'oauth',
  'mcp',
  // Metadata image routes (share cards, home-screen icon).
  'opengraph-image',
  'twitter-image',
  'apple-icon',
  'icon',
  'platform',
])

/** True when a first path segment names a real community (not a reserved app route). */
export function isCommunitySlugSegment(segment: string): boolean {
  return segment !== '' && !NON_COMMUNITY_SEGMENTS.has(segment) && !segment.includes('.')
}
