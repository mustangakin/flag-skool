'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { BubbleView } from '@/lib/agent-bubbles'
import type { CohostClientConfig } from '@/actions/agent'
import { AgentBubble } from '@/components/agent/agent-bubble'

type AgentThread = {
  cohost: CohostClientConfig | undefined
  displayName: string
  canModerate: boolean
  byComment: Map<string, BubbleView[]>
}

const AgentThreadContext = createContext<AgentThread | null>(null)

/** Gives every comment row in a thread its Co-Host bubbles without prop drilling. */
export function AgentThreadProvider({
  bubbles,
  cohost,
  canModerate,
  children,
}: {
  bubbles: BubbleView[]
  cohost: CohostClientConfig | undefined
  canModerate: boolean
  children: ReactNode
}) {
  const byComment = new Map<string, BubbleView[]>()
  for (const b of bubbles) {
    if (!b.anchor.commentId) continue
    const list = byComment.get(b.anchor.commentId) ?? []
    list.push(b)
    byComment.set(b.anchor.commentId, list)
  }
  return (
    <AgentThreadContext.Provider
      value={{ cohost, displayName: cohost?.displayName ?? 'Co-Host', canModerate, byComment }}
    >
      {children}
    </AgentThreadContext.Provider>
  )
}

export function useAgentThread(): AgentThread | null {
  return useContext(AgentThreadContext)
}

/** Pinned first, then oldest first. */
export function sortBubbles(bubbles: BubbleView[]): BubbleView[] {
  return [...bubbles].sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.createdAt.localeCompare(b.createdAt))
}

/** The bubbles attached to one comment. */
export function CommentBubbles({ commentId }: { commentId: string }) {
  const thread = useAgentThread()
  const bubbles = thread?.byComment.get(commentId)
  if (!thread || !bubbles?.length) return null
  return (
    <>
      {sortBubbles(bubbles).map((b) => (
        <AgentBubble key={b.runId} bubble={b} displayName={thread.displayName} canModerate={thread.canModerate} />
      ))}
    </>
  )
}
