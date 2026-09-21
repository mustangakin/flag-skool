/**
 * Only allow redirecting to a local path. Rejects absolute URLs and
 * protocol-relative (`//host`, `/\host`) values to avoid open redirects.
 */
export function safeRedirectPath(value: unknown, fallback = '/discover'): string {
  const v = typeof value === 'string' ? value : ''
  return v.startsWith('/') && !v.startsWith('//') && !v.startsWith('/\\') ? v : fallback
}
