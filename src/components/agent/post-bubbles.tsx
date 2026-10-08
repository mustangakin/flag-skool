'use client'

import type { BubbleView } from '@/lib/agent-bubbles'
import { AgentBubble } from '@/components/agent/agent-bubble'
import { sortBubbles } from '@/components/agent/agent-thread-context'

/** Co-Host answers to the post itself (asked in the post body), under the post. */
export function PostBubbles({
  bubbles,
  displayName,
  canModerate,
}: {
  bubbles: BubbleView[]
  displayName: string
  canModerate: boolean
}) {
  const own = bubbles.filter((b) => !b.anchor.commentId)
  if (own.length === 0) return null
  return (
    <div className="mt-4">
      {sortBubbles(own).map((b) => (
        <AgentBubble key={b.runId} bubble={b} displayName={displayName} canModerate={canModerate} />
      ))}
    </div>
  )
}
