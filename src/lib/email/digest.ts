/**
 * Email digest rendering. Pure (no DB, no network) so it's unit-tested. The cron
 * route gathers the items; this turns them into subject + HTML + plain text.
 */

export type DigestItem = {
  communityName: string
  actorName: string
  text: string
  /** Absolute URL to open the item. */
  url: string | null
}

export type RenderedDigest = { subject: string; html: string; text: string }

/** Lookback cap: a first digest (or one after a long gap) covers at most this many days. */
export const DIGEST_MAX_LOOKBACK_DAYS = 7

/** Most items listed in one email; the rest are summarized as a count. */
export const DIGEST_MAX_ITEMS = 20

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Start of the window this digest covers. */
export function digestWindowStart(lastSentAt: Date | null, now: Date): Date {
  const cap = new Date(now.getTime() - DIGEST_MAX_LOOKBACK_DAYS * 24 * 60 * 60 * 1000)
  return lastSentAt && lastSentAt > cap ? lastSentAt : cap
}

export function renderDigest(input: {
  recipientName: string | null
  items: DigestItem[]
  appUrl: string
  unsubscribeUrl: string
}): RenderedDigest {
  const { items, appUrl, unsubscribeUrl } = input
  const shown = items.slice(0, DIGEST_MAX_ITEMS)
  const more = items.length - shown.length
  const greeting = `Hi ${input.recipientName?.trim() || 'there'},`
  const subject = `Your Flag Skool digest: ${items.length} update${items.length === 1 ? '' : 's'}`

  // Group by community, preserving first-seen order.
  const groups = new Map<string, DigestItem[]>()
  for (const item of shown) {
    const list = groups.get(item.communityName) ?? []
    list.push(item)
    groups.set(item.communityName, list)
  }

  const htmlGroups = Array.from(groups.entries())
    .map(([community, list]) => {
      const rows = list
        .map((i) => {
          const line = `<strong>${escapeHtml(i.actorName)}</strong> ${escapeHtml(i.text)}`
          return i.url
            ? `<li style="margin:0 0 8px"><a href="${escapeHtml(i.url)}" style="color:#111;text-decoration:none">${line}</a></li>`
            : `<li style="margin:0 0 8px">${line}</li>`
        })
        .join('')
      return `<h3 style="margin:20px 0 8px;font-size:15px">${escapeHtml(community)}</h3><ul style="padding-left:18px;margin:0">${rows}</ul>`
    })
    .join('')

  const html = `<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;color:#111;max-width:560px;margin:0 auto;padding:24px">
<p>${escapeHtml(greeting)}</p>
<p>Here's what happened in your communities since your last digest.</p>
${htmlGroups}
${more > 0 ? `<p style="color:#555">…and ${more} more.</p>` : ''}
<p style="margin-top:24px"><a href="${escapeHtml(appUrl)}" style="color:#111">Open Flag Skool</a></p>
<p style="margin-top:32px;font-size:12px;color:#777">You're getting this because you turned on email digests.
<a href="${escapeHtml(unsubscribeUrl)}" style="color:#777">Unsubscribe</a></p>
</body></html>`

  const textGroups = Array.from(groups.entries())
    .map(([community, list]) => {
      const rows = list.map((i) => `- ${i.actorName} ${i.text}${i.url ? ` (${i.url})` : ''}`).join('\n')
      return `${community}\n${rows}`
    })
    .join('\n\n')

  const text = [
    greeting,
    '',
    "Here's what happened in your communities since your last digest.",
    '',
    textGroups,
    more > 0 ? `\n…and ${more} more.` : '',
    '',
    `Open Flag Skool: ${appUrl}`,
    `Unsubscribe: ${unsubscribeUrl}`,
  ].join('\n')

  return { subject, html, text }
}
