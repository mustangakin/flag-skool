import 'server-only'

import type { Principal } from '@/server/principal'
import { handleCohostMention } from '@/server/agent/trigger'
import { requestIndex } from '@/server/agent/jobs'

/**
 * Fired after a post or comment is committed. The single seam where follow-up
 * work hangs off new content (Co-Host answers, knowledge indexing), so the
 * create services stay focused on the write itself.
 */
export type ContentCreatedEvent =
  | { kind: 'post'; principal: Principal; postId: string; text: string; options: ContentOptions }
  | { kind: 'comment'; principal: Principal; postId: string; commentId: string; text: string; options: ContentOptions }

export type ContentOptions = {
  /** Who may see Co-Host's answer when the content tags @cohost. */
  cohostVisibility?: 'private' | 'public'
}

type Listener = (event: ContentCreatedEvent) => Promise<void>

/** Re-index the post: comments by staff become part of its searchable answer. */
async function reindexPost(event: ContentCreatedEvent): Promise<void> {
  if (event.kind === 'comment' && !event.principal.canModerate) return
  await requestIndex({ kind: 'post', refId: event.postId, communityId: event.principal.community.id })
}

const LISTENERS: Listener[] = [handleCohostMention, reindexPost]

/** Run every listener. A failing listener is logged and never fails the write. */
export async function emitContentCreated(event: ContentCreatedEvent): Promise<void> {
  for (const listener of LISTENERS) {
    try {
      await listener(event)
    } catch (err) {
      console.error('[content-events] listener failed', { kind: event.kind, err })
    }
  }
}
