'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { MessageCircle } from 'lucide-react'
import { getUnreadChatCount } from '@/actions/chat'

const POLL_MS = 30_000

/** Chat nav icon with an unread-count badge (global across communities — chat has no per-community scope). */
export function ChatIcon({ slug }: { slug: string }) {
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    let active = true
    async function run() {
      const count = await getUnreadChatCount()
      if (active) setUnread(count)
    }
    const first = setTimeout(run, 0)
    const id = setInterval(run, POLL_MS)
    return () => {
      active = false
      clearTimeout(first)
      clearInterval(id)
    }
  }, [])

  return (
    <Link
      href={`/${slug}/chat`}
      aria-label={`Chats${unread ? `, ${unread} unread` : ''}`}
      className="relative grid size-10 place-items-center rounded-full text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
    >
      <MessageCircle aria-hidden />
      {unread > 0 && (
        <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[0.625rem] font-semibold leading-none text-accent-fg tabular-nums ring-2 ring-bg">
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </Link>
  )
}
