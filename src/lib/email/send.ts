import 'server-only'

/**
 * Transactional email via Resend's REST API (plain fetch — no SDK dependency).
 * Every email feature checks isEmailConfigured() first and degrades to a no-op
 * when keys are absent, so local dev never needs an email account.
 */

const RESEND_URL = 'https://api.resend.com/emails'

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM)
}

export type SendEmailInput = {
  to: string
  subject: string
  html: string
  text: string
  /** One-click unsubscribe URL (RFC 8058) — adds List-Unsubscribe headers. */
  unsubscribeUrl?: string
}

export async function sendEmail(input: SendEmailInput): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isEmailConfigured()) return { ok: false, error: 'Email is not configured.' }

  const headers: Record<string, string> = {}
  if (input.unsubscribeUrl) {
    headers['List-Unsubscribe'] = `<${input.unsubscribeUrl}>`
    headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click'
  }

  try {
    const res = await fetch(RESEND_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
        headers,
      }),
    })
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { message?: string } | null
      return { ok: false, error: body?.message ?? `Resend request failed (${res.status})` }
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Email send failed.' }
  }
}

/** Secret for unsubscribe tokens, or null when unset (digests are then disabled). */
export function emailTokenSecret(): string | null {
  return process.env.EMAIL_TOKEN_SECRET || null
}
