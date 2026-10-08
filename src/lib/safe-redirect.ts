/**
 * Only allow redirecting to a local path. Rejects absolute URLs and
 * protocol-relative (`//host`, `/\host`) values to avoid open redirects.
 */
export function safeRedirectPath(value: unknown, fallback = '/discover'): string {
  const v = typeof value === 'string' ? value : ''
  if (!v.startsWith('/') || v.startsWith('//')) return fallback
  // Browsers drop tabs/newlines and treat backslashes as slashes, so "/\t/evil.com"
  // or "/\\evil.com" would become "//evil.com". Reject them outright.
  if (/[\u0000-\u001f\\]/.test(v)) return fallback
  try {
    return new URL(v, 'http://local.invalid').origin === 'http://local.invalid' ? v : fallback
  } catch {
    return fallback
  }
}
