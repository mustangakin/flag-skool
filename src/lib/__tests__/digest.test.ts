import { describe, expect, test } from 'vitest'
import { DIGEST_MAX_ITEMS, digestWindowStart, escapeHtml, renderDigest, type DigestItem } from '../email/digest'
import { signUnsubscribeToken, verifyUnsubscribeToken } from '../email/unsubscribe-token'
import { notificationHref, notificationText } from '../notification-text'

const item = (n: number, community = 'Flag Skool'): DigestItem => ({
  communityName: community,
  actorName: `Member ${n}`,
  text: 'commented on your post',
  url: `https://flag.school/flag-skool/community/post/${n}`,
})

describe('renderDigest', () => {
  const base = { recipientName: 'Ada', appUrl: 'https://flag.school', unsubscribeUrl: 'https://flag.school/unsub?x=1' }

  test('subject counts updates; html and text both carry the unsubscribe link', () => {
    const d = renderDigest({ ...base, items: [item(1), item(2)] })
    expect(d.subject).toBe('Your Flag Skool digest: 2 updates')
    expect(d.html).toContain('https://flag.school/unsub?x=1')
    expect(d.text).toContain('Unsubscribe: https://flag.school/unsub?x=1')
  })

  test('groups by community', () => {
    const d = renderDigest({ ...base, items: [item(1, 'A'), item(2, 'B'), item(3, 'A')] })
    expect(d.text.indexOf('\nB\n')).toBeGreaterThan(d.text.indexOf('A\n'))
    expect(d.text.match(/^A$/m)).not.toBeNull()
  })

  test('caps the list and summarizes the rest', () => {
    const items = Array.from({ length: DIGEST_MAX_ITEMS + 5 }, (_, i) => item(i))
    const d = renderDigest({ ...base, items })
    expect(d.text).toContain('…and 5 more.')
  })

  test('escapes user content (no HTML injection via names)', () => {
    const d = renderDigest({ ...base, items: [{ ...item(1), actorName: '<script>x</script>' }] })
    expect(d.html).not.toContain('<script>x</script>')
    expect(d.html).toContain('&lt;script&gt;')
    expect(escapeHtml(`"'&`)).toBe('&quot;&#39;&amp;')
  })
})

describe('digestWindowStart', () => {
  const now = new Date('2026-10-07T08:00:00Z')

  test('starts at the last send when recent', () => {
    const last = new Date('2026-10-01T08:00:00Z')
    expect(digestWindowStart(last, now)).toEqual(last)
  })

  test('never looks back more than 7 days', () => {
    expect(digestWindowStart(null, now).toISOString()).toBe('2026-09-30T08:00:00.000Z')
    expect(digestWindowStart(new Date('2026-01-01'), now).toISOString()).toBe('2026-09-30T08:00:00.000Z')
  })
})

describe('unsubscribe tokens', () => {
  test('round-trip with the right secret only', () => {
    const t = signUnsubscribeToken('user-1', 's3cret')
    expect(verifyUnsubscribeToken('user-1', t, 's3cret')).toBe(true)
    expect(verifyUnsubscribeToken('user-2', t, 's3cret')).toBe(false)
    expect(verifyUnsubscribeToken('user-1', t, 'other')).toBe(false)
    expect(verifyUnsubscribeToken('user-1', 'garbage', 's3cret')).toBe(false)
    expect(verifyUnsubscribeToken('user-1', t, '')).toBe(false)
  })
})

describe('notification text + links', () => {
  test('classroom notifications name the course', () => {
    expect(notificationText('course_published', 'Paid Ads 101')).toBe('published a new course: Paid Ads 101')
    expect(notificationText('lesson_added', 'Paid Ads 101')).toBe('added a new lesson to Paid Ads 101')
    expect(notificationText('reply')).toBe('replied to your comment')
  })

  test('course links win over post links', () => {
    expect(notificationHref({ communitySlug: 'fs', postId: 'p1', courseSlug: 'ads' })).toBe('/fs/classroom/ads')
    expect(notificationHref({ communitySlug: 'fs', postId: 'p1', courseSlug: null })).toBe('/fs/community/post/p1')
    expect(notificationHref({ communitySlug: 'fs', postId: null, courseSlug: null })).toBeNull()
  })
})
