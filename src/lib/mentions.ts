/**
 * @mentions in posts and comments. Pure (no Prisma) so the composer, the server
 * and tests share one parser.
 *
 * A mention is `@handle` where handle follows the profile rule (3–30 chars of
 * lowercase letters, numbers and hyphens). Emails, mentions inside code, and
 * handles glued to a preceding word are ignored.
 */

/** The AI assistant's fixed handle. Reserved in RESERVED_HANDLES so no member can take it. */
export const COHOST_HANDLE = 'cohost'

/** At most this many members are notified for one post or comment, to stop mass-pinging. */
export const MAX_MENTION_NOTIFICATIONS = 5

const HANDLE = '[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])'
// Start of text or a character that can't be part of an email/word before the @.
const MENTION_RE = new RegExp(`(^|[^a-z0-9_.@/\\\\-])@(${HANDLE})(?![a-z0-9-])`, 'gi')

/** Remove fenced and inline code so `@handle` inside code isn't a mention. */
function stripCode(text: string): string {
  return text.replace(/```[\s\S]*?```/g, ' ').replace(/`[^`\n]*`/g, ' ')
}

/** Unique lowercase handles mentioned in `text`, in first-seen order. */
export function parseMentions(text: string): string[] {
  const seen = new Set<string>()
  for (const match of stripCode(text).matchAll(MENTION_RE)) {
    seen.add(match[2].toLowerCase())
  }
  return [...seen]
}

/** True when the text tags the AI assistant. */
export function mentionsCohost(text: string): boolean {
  return parseMentions(text).includes(COHOST_HANDLE)
}

/** Member handles to notify: excludes the assistant, capped. */
export function memberHandlesToNotify(text: string): string[] {
  return parseMentions(text)
    .filter((h) => h !== COHOST_HANDLE)
    .slice(0, MAX_MENTION_NOTIFICATIONS)
}

/**
 * The partial `@query` the caret is in, for autocomplete. Returns the query
 * (possibly empty, right after typing `@`) and where the `@` starts, or null
 * when the caret isn't in a mention.
 */
export function activeMentionQuery(text: string, caret: number): { query: string; start: number } | null {
  const before = text.slice(0, caret)
  const match = /(^|[^a-z0-9_.@/\\-])@([a-z0-9-]{0,30})$/i.exec(before)
  if (!match) return null
  const query = match[2]
  return { query: query.toLowerCase(), start: caret - query.length - 1 }
}

/** Replace the active `@query` with `@handle ` and return the new text and caret. */
export function insertMention(
  text: string,
  active: { start: number; query: string },
  handle: string,
): { text: string; caret: number } {
  const end = active.start + 1 + active.query.length
  const inserted = `@${handle} `
  return {
    text: text.slice(0, active.start) + inserted + text.slice(end),
    caret: active.start + inserted.length,
  }
}
