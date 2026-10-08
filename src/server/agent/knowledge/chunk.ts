/**
 * Pure text helpers for the knowledge index: HTML to plain text, splitting text
 * into overlapping chunks, and a cheap token estimate. No server imports, so
 * they're unit-tested directly.
 */

/** About 600 tokens at ~4 characters per token. */
export const CHUNK_MAX_CHARS = 2400
const CHUNK_OVERLAP_CHARS = 200

const ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
}

/** Lesson HTML to readable plain text: block tags become line breaks, list items get a dash. */
export function htmlToText(html: string | null | undefined): string {
  if (!html) return ''
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|blockquote|pre|tr|ul|ol)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z#0-9]+;/gi, (e) => ENTITIES[e.toLowerCase()] ?? ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4)
}

/**
 * Split text into chunks of at most `max` characters, preferring paragraph
 * then sentence boundaries, with a small overlap so an answer that straddles
 * a boundary is still found.
 */
export function chunkText(text: string, max = CHUNK_MAX_CHARS): string[] {
  const clean = text.trim()
  if (!clean) return []
  if (clean.length <= max) return [clean]

  const chunks: string[] = []
  let start = 0
  while (start < clean.length) {
    let end = Math.min(start + max, clean.length)
    if (end < clean.length) {
      const window = clean.slice(start, end)
      const para = window.lastIndexOf('\n\n')
      const sentence = Math.max(window.lastIndexOf('. '), window.lastIndexOf('\n'))
      const cut = para > max * 0.5 ? para : sentence > max * 0.5 ? sentence + 1 : -1
      if (cut > 0) end = start + cut
    }
    const piece = clean.slice(start, end).trim()
    if (piece) chunks.push(piece)
    if (end >= clean.length) break
    start = Math.max(end - CHUNK_OVERLAP_CHARS, start + 1)
  }
  return chunks
}

/**
 * Words for an OR full-text query. Only [a-z0-9] survive, so the result is
 * safe to hand to Postgres `to_tsquery` as `word:* | word:*`.
 */
export function toPrefixOrQuery(query: string, maxTerms = 12): string | null {
  const words = [...new Set(query.toLowerCase().match(/[a-z0-9]{2,}/g) ?? [])].slice(0, maxTerms)
  if (words.length === 0) return null
  return words.map((w) => `${w}:*`).join(' | ')
}
