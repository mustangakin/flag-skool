'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { MessageCircle } from 'lucide-react'
import { getUnreadChatCount } from '@/actions/chat'
import { CHAT_READ_EVENT } from '@/lib/chat-events'
import { CountBadge } from '@/components/ui/count-badge'

const POLL_MS = 30_000

/** Header link to chats with an unread-message badge, polled like the notifications bell. */
export function ChatButton({ slug }: { slug: string }) {
  const [unread, setUnread] = useState(0)
  const pathname = usePathname()

  useEffect(() => {
    let active = true
    async function run() {
      const count = await getUnreadChatCount()
      if (active) setUnread(count)
    }
    // Refetch on navigation and whenever the chat view marks a thread read.
    const first = setTimeout(run, 0)
    const id = setInterval(run, POLL_MS)
    window.addEventListener(CHAT_READ_EVENT, run)
    return () => {
      active = false
      clearTimeout(first)
      clearInterval(id)
      window.removeEventListener(CHAT_READ_EVENT, run)
    }
  }, [pathname])

  return (
    <Link
      href={`/${slug}/chat`}
      aria-label={`Chats${unread ? `, ${unread} unread` : ''}`}
      className="relative grid size-10 place-items-center rounded-full text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
    >
      <MessageCircle aria-hidden />
      <CountBadge count={unread} />
    </Link>
  )
}
