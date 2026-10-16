export const dynamic = 'force-dynamic'
export const maxDuration = 300

import crypto from 'crypto'
import { prisma } from '@/lib/prisma'
import { emailTokenSecret, isEmailConfigured, sendEmail } from '@/lib/email/send'
import { digestWindowStart, renderDigest } from '@/lib/email/digest'
import { collectDigestItems } from '@/lib/email/collect-digest'
import { signUnsubscribeToken } from '@/lib/email/unsubscribe-token'

/** Members processed per run — keeps one invocation well inside maxDuration. */
const BATCH = 500

/** Don't email anyone more often than this, even if the cron fires early or twice. */
const MIN_INTERVAL_MS = 6 * 24 * 60 * 60 * 1000

function appUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
}

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  const header = request.headers.get('authorization') ?? ''
  const expected = `Bearer ${secret}`
  return header.length === expected.length && crypto.timingSafeEqual(Buffer.from(header), Buffer.from(expected))
}

/**
 * Weekly opt-in email digest (Vercel Cron, see vercel.json). A REST route
 * rather than a Server Action because the scheduler calls it over HTTP; it's
 * protected by CRON_SECRET, which Vercel sends as a Bearer token.
 *
 * Sends only to members who opted in, only when they have unread activity, and
 * at most once per ~week. Members are picked oldest-digest-first so a backlog
 * larger than one batch drains over consecutive runs.
 */
export async function GET(request: Request) {
  if (!authorized(request)) return new Response('Unauthorized', { status: 401 })

  const secret = emailTokenSecret()
  if (!isEmailConfigured() || !secret) {
    return Response.json({ skipped: 'Email is not configured (RESEND_API_KEY, EMAIL_FROM, EMAIL_TOKEN_SECRET).' })
  }

  const now = new Date()
  const due = new Date(now.getTime() - MIN_INTERVAL_MS)
  const members = await prisma.profile.findMany({
    where: { digest_opt_in: true, OR: [{ digest_last_sent_at: null }, { digest_last_sent_at: { lte: due } }] },
    orderBy: { digest_last_sent_at: { sort: 'asc', nulls: 'first' } },
    take: BATCH,
    select: { id: true, full_name: true, digest_last_sent_at: true },
  })
  if (members.length === 0) return Response.json({ sent: 0, skipped: 0, failed: 0 })

  // Emails live in Supabase's auth schema, not on profiles.
  const ids = members.map((m) => m.id)
  const emailRows = await prisma.$queryRaw<{ id: string; email: string | null }[]>`
    SELECT id, email FROM auth.users WHERE id = ANY(${ids}::uuid[])`
  const emailById = new Map(emailRows.map((r) => [r.id, r.email]))

  let sent = 0
  let skipped = 0
  let failed = 0
  for (const m of members) {
    const email = emailById.get(m.id)
    const items = email ? await collectDigestItems(m.id, digestWindowStart(m.digest_last_sent_at, now), appUrl()) : []

    if (!email || items.length === 0) {
      // Nothing to say: advance the window so next week starts fresh.
      await prisma.profile.update({ where: { id: m.id }, data: { digest_last_sent_at: now } })
      skipped++
      continue
    }

    const unsubscribeUrl = `${appUrl()}/api/email/unsubscribe?u=${m.id}&t=${signUnsubscribeToken(m.id, secret)}`
    const digest = renderDigest({ recipientName: m.full_name, items, appUrl: appUrl(), unsubscribeUrl })
    const res = await sendEmail({ to: email, ...digest, unsubscribeUrl })
    if (res.ok) {
      await prisma.profile.update({ where: { id: m.id }, data: { digest_last_sent_at: now } })
      sent++
    } else {
      // Leave digest_last_sent_at alone so the member is retried next run.
      console.error('[cron/digest] send failed', m.id, res.error)
      failed++
    }
  }

  return Response.json({ sent, skipped, failed })
}
