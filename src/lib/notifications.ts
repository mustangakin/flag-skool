/**
 * Pure helpers for notification copy and links. No Prisma, so they're shared by
 * the server action and unit tests.
 */

const KIND_TEXT: Record<string, string> = {
  comment: 'commented on your post',
  reply: 'replied to your comment',
  mention: 'mentioned you',
  agent_answer: 'answered your question',
  agent_escalation: 'flagged a question for the team',
}

/** The sentence after the actor's name, e.g. "liked your comment". */
export function notificationText(kind: string, opts: { onComment?: boolean } = {}): string {
  if (kind === 'like') return opts.onComment ? 'liked your comment' : 'liked your post'
  return KIND_TEXT[kind] ?? 'interacted with you'
}

/** The post the notification opens, in its own community. Null when either part is missing. */
export function notificationHref(a: { communitySlug: string | null; postId: string | null }): string | null {
  if (!a.communitySlug || !a.postId) return null
  return `/${a.communitySlug}/community/post/${a.postId}`
}
