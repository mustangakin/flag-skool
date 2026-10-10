import type { Metadata } from 'next'
import { getViewerProfile, getCommunityBySlug } from '@/lib/community'
import { getThreads } from '@/actions/chat'
import { ChatView } from '@/components/chat/chat-view'
import Link from 'next/link'
import { Lock } from 'lucide-react'
import { buttonClasses } from '@/components/ui/button-classes'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'

export const metadata: Metadata = { title: 'Chat' }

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
      <div className="mx-auto max-w-md rounded-card border border-border bg-surface">
        <EmptyState
          icon={Lock}
          title={`Chat unlocks at level ${chatUnlockLevel}`}
          description={`You're at level ${viewer.level}. Likes on your posts and comments earn the points to get there.`}
          action={
            <Link href={`/${communitySlug}/leaderboards`} className={buttonClasses({ variant: 'secondary' })}>
              See how points work
            </Link>
          }
        />
      </div>
    )
  }

  const { thread } = await searchParams
  const threads = await getThreads(community.id)

  return (
    <div className="space-y-5">
      <PageHeader title="Chat" description="Direct messages with members of this community." />
      <ChatView threads={threads} initialThreadId={thread ?? null} timeZone={viewer.timezone} />
    </div>
  )
}
