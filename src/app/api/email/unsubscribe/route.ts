export const dynamic = 'force-dynamic'

import { prisma } from '@/lib/prisma'
import { emailTokenSecret } from '@/lib/email/send'
import { escapeHtml } from '@/lib/email/digest'
import { verifyUnsubscribeToken } from '@/lib/email/unsubscribe-token'

/*
 * Digest unsubscribe. No login needed: the link carries an HMAC of the user id.
 * GET only shows a confirm button (email scanners prefetch links, and a GET that
 * unsubscribes would fire on prefetch); POST does the work. Mail clients'
 * one-click unsubscribe (RFC 8058, List-Unsubscribe-Post) also POSTs here.
 */

function page(body: string, status = 200): Response {
  return new Response(
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Email digest — Flag Skool</title></head>
<body style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:64px auto;padding:0 16px;color:#111">${body}</body></html>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  )
}

function valid(userId: string | null, token: string | null): userId is string {
  const secret = emailTokenSecret()
  return Boolean(secret && userId && token && verifyUnsubscribeToken(userId, token, secret))
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const userId = url.searchParams.get('u')
  const token = url.searchParams.get('t')
  if (!valid(userId, token)) return page('<p>This unsubscribe link is invalid or has expired.</p>', 400)

  const action = `/api/email/unsubscribe?u=${encodeURIComponent(userId)}&t=${encodeURIComponent(token ?? '')}`
  return page(`<h1 style="font-size:20px">Stop email digests?</h1>
<p>You'll still see notifications inside Flag Skool.</p>
<form method="post" action="${escapeHtml(action)}"><button type="submit" style="padding:10px 18px;font-size:15px;cursor:pointer">Unsubscribe</button></form>`)
}

export async function POST(request: Request) {
  const url = new URL(request.url)
  const userId = url.searchParams.get('u')
  const token = url.searchParams.get('t')
  if (!valid(userId, token)) return page('<p>This unsubscribe link is invalid or has expired.</p>', 400)

  await prisma.profile.updateMany({ where: { id: userId }, data: { digest_opt_in: false } })
  return page(`<h1 style="font-size:20px">You're unsubscribed</h1>
<p>You won't get email digests any more. You can turn them back on in Settings → Notifications.</p>`)
}
