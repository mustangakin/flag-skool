import type { Metadata } from 'next'
import { getViewerProfile } from '@/lib/community'
import { getThreads } from '@/actions/chat'
import { ChatView } from '@/components/chat/chat-view'
import { Card } from '@/components/ui/card'
import { CHAT_UNLOCK_LEVEL } from '@/lib/gamification'

export const metadata: Metadata = { title: 'Chat — Flag Skool' }

type PageProps = { searchParams: Promise<{ thread?: string }> }

export default async function ChatPage({ searchParams }: PageProps) {
  const viewer = await getViewerProfile()
  if (!viewer) return null

  if (viewer.level < CHAT_UNLOCK_LEVEL) {
    return (
      <Card className="mx-auto max-w-md p-10 text-center">
        <span className="text-3xl">🔒</span>
        <h1 className="mt-3 text-lg font-semibold text-fg">Chat is locked</h1>
        <p className="mt-2 text-sm text-fg-muted">
          Direct messaging unlocks at Level {CHAT_UNLOCK_LEVEL}. Keep contributing —
          you&apos;re at Level {viewer.level}.
        </p>
      </Card>
    )
  }

  const { thread } = await searchParams
  const threads = await getThreads()

  return <ChatView threads={threads} initialThreadId={thread ?? null} />
}
