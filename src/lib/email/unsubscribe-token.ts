import crypto from 'crypto'

/**
 * Stateless unsubscribe tokens: HMAC-SHA256 of the user id with a server secret.
 * Lets a digest's unsubscribe link work without a login or a stored token.
 */

export function signUnsubscribeToken(userId: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(`digest-unsub:${userId}`).digest('hex')
}

export function verifyUnsubscribeToken(userId: string, token: string, secret: string): boolean {
  if (!userId || !token || !secret) return false
  const expected = signUnsubscribeToken(userId, secret)
  if (expected.length !== token.length) return false
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(token))
}
