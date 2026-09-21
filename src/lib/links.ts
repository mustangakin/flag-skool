/**
 * Links in post text. Bodies are plain text; links typed or added with the
 * composer's link button are made clickable when the post is shown. Only
 * http(s) is ever linked, so a `javascript:` URL stays inert text.
 */

export type TextPart = { type: 'text' | 'link'; value: string }

const URL_IN_TEXT = /https?:\/\/[^\s<>"]+/g
/** Punctuation that usually ends a sentence rather than the URL. */
const TRAILING = /[.,;:!?)\]}'"]+$/

/** Normalise a pasted address to an http(s) URL, or null if it isn't one. */
export function toSafeLink(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed || /\s/.test(trimmed)) return null
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
  if (hasScheme && !/^https?:\/\//i.test(trimmed)) return null
  try {
    const url = new URL(hasScheme ? trimmed : `https://${trimmed}`)
    // A real site has a dot in its host (rules out "localhost", "not").
    return url.hostname.includes('.') ? url.href : null
  } catch {
    return null
  }
}

/** Split text into plain runs and http(s) links, in order. */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = []
  let last = 0
  for (const match of text.matchAll(URL_IN_TEXT)) {
    const url = match[0].replace(TRAILING, '')
    const start = match.index
    if (start > last) parts.push({ type: 'text', value: text.slice(last, start) })
    parts.push({ type: 'link', value: url })
    last = start + url.length
  }
  if (last < text.length) parts.push({ type: 'text', value: text.slice(last) })
  return parts
}
