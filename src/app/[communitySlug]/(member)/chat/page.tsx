import type { Metadata } from 'next'
import { getViewerProfile, getCommunityBySlug } from '@/lib/community'
import { getThreads } from '@/actions/chat'
import { ChatView } from '@/components/chat/chat-view'
import { Card } from '@/components/ui/card'

export const metadata: Metadata = { title: 'Chat — Flag Skool' }

type PageProps = {
  params: Promise<{ communitySlug: string }>
  searchParams: Promise<{ thread?: string }>
}

export default async function ChatPage({ params, searchParams }: PageProps) {
  const { communitySlug } = await params
  const [viewer, community] = await Promise.all([
    getViewerProfile(),
    getCommunityBySlug(communitySlug),
  ])
  if (!viewer || !community) return null

  const chatUnlockLevel = community.chat_unlock_level
  if (viewer.level < chatUnlockLevel) {
    return (
      <Card className="mx-auto max-w-md p-10 text-center">
        <span className="text-3xl">🔒</span>
        <h1 className="mt-3 text-lg font-semibold text-fg">Chat is locked</h1>
        <p className="mt-2 text-sm text-fg-muted">
          Direct messaging unlocks at Level {chatUnlockLevel}. Keep contributing —
          you&apos;re at Level {viewer.level}.
        </p>
      </Card>
    )
  }

  const { thread } = await searchParams
  const threads = await getThreads(community.id)

  return <ChatView threads={threads} initialThreadId={thread ?? null} />
}
