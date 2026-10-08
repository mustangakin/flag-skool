/**
 * Who sees which Co-Host bubble, and what state it's in. Pure: shared by the
 * server actions and tests.
 */

export type BubbleState = 'answering' | 'answered' | 'not_found' | 'refused' | 'capped' | 'failed'

export type BubbleCitation = { kind: string; id: string; title: string; href: string }

export type BubbleView = {
  runId: string
  replyId: string | null
  anchor: { postId: string | null; commentId: string | null }
  state: BubbleState
  /** Why a capped ask has no answer: level, rate or cap. */
  cappedReason: string | null
  visibility: 'private' | 'public'
  bodyMd: string | null
  /** Safe HTML of the answer, rendered on the server (see agent-markdown). */
  bodyHtml: string | null
  citations: BubbleCitation[]
  isMine: boolean
  hidden: boolean
  pinned: boolean
  edited: boolean
  myRating: number | null
  helpfulCount: number
  createdAt: string
}

export type RunRow = {
  id: string
  principal_id: string
  status: string
  error_code: string | null
  visibility: string
  anchor_post_id: string | null
  anchor_comment_id: string | null
  created_at: Date
  reply: {
    id: string
    outcome: string
    body_md: string
    citations: unknown
    state: string
    visibility: string
    edited_by: string | null
    helpful_count: number
    feedback: { user_id: string; rating: number }[]
  } | null
}

/**
 * Can this viewer see this run's bubble inline?
 * - The asker always sees their own (any state).
 * - Others only see answered, public, not-hidden replies.
 * - Moderators also see hidden public replies (to unhide them).
 * Private answers are never shown inline to anyone but the asker.
 */
export function canSeeBubble(run: RunRow, viewer: { id: string; canModerate: boolean }): boolean {
  if (run.principal_id === viewer.id) return true
  const reply = run.reply
  if (!reply || reply.visibility !== 'public') return false
  if (reply.state === 'hidden') return viewer.canModerate
  return true
}

function stateOf(run: RunRow): BubbleState {
  if (run.reply) {
    if (run.reply.outcome === 'not_found') return 'not_found'
    if (run.reply.outcome === 'refused') return 'refused'
    return 'answered'
  }
  if (run.status === 'queued' || run.status === 'running') return 'answering'
  if (run.status === 'capped') return 'capped'
  return 'failed'
}

/** Stored citations, keeping only well-formed community-relative links. */
export function parseCitations(raw: unknown): BubbleCitation[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((c) => {
    if (!c || typeof c !== 'object') return []
    const { kind, id, title, href } = c as Record<string, unknown>
    // Only community-relative links: never let a stored value point off-site.
    if (typeof href !== 'string' || !href.startsWith('/') || href.startsWith('//')) return []
    return [{ kind: String(kind), id: String(id), title: String(title), href }]
  })
}

export function toBubbleView(run: RunRow, viewerId: string): BubbleView {
  const reply = run.reply
  return {
    runId: run.id,
    replyId: reply?.id ?? null,
    anchor: { postId: run.anchor_post_id, commentId: run.anchor_comment_id },
    state: stateOf(run),
    cappedReason: run.status === 'capped' ? run.error_code : null,
    visibility: (reply?.visibility ?? run.visibility) === 'public' ? 'public' : 'private',
    bodyMd: reply?.body_md ?? null,
    bodyHtml: null,
    citations: parseCitations(reply?.citations),
    isMine: run.principal_id === viewerId,
    hidden: reply?.state === 'hidden',
    pinned: reply?.state === 'pinned',
    edited: Boolean(reply?.edited_by),
    myRating: reply?.feedback.find((f) => f.user_id === viewerId)?.rating ?? null,
    helpfulCount: reply?.helpful_count ?? 0,
    createdAt: run.created_at.toISOString(),
  }
}

/**
 * A private answer may only become public when every lesson it cites is open
 * to all members. Otherwise sharing it would hand locked content to everyone.
 */
export function canShareCitations(citations: BubbleCitation[], publicCourseLessonIds: Set<string>): boolean {
  return citations.every((c) => c.kind !== 'lesson' || publicCourseLessonIds.has(c.id))
}
