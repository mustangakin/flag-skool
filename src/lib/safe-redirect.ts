/**
 * Validates a redirectTo value from query params.
 * Only allows relative paths — strips anything that looks like an external URL.
 */
export function safeRedirectTo(value: unknown, fallback = '/dashboard'): string {
  if (typeof value !== 'string') return fallback

  // Must be a relative path — reject anything with a protocol or protocol-relative URL
  if (value.startsWith('//') || /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(value)) {
    return fallback
  }

  // Must start with /
  if (!value.startsWith('/')) return fallback

  return value
}
