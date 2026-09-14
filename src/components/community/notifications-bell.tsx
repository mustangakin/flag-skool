'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { getNotifications, markNotificationsRead, type NotificationView } from '@/actions/notifications'
import { useOnClickOutside } from '@/hooks/use-on-click-outside'
import { Avatar } from '@/components/ui/avatar'
import { relativeTime } from '@/lib/time'

const POLL_MS = 30_000

export function NotificationsBell({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<NotificationView[]>([])
  const [unread, setUnread] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  useOnClickOutside(ref, () => setOpen(false), open)

  useEffect(() => {
    let active = true
    async function run() {
      const { items: next, unread: u } = await getNotifications()
      if (!active) return
      setItems(next)
      setUnread(u)
    }
    // Scheduled (not synchronous in the effect body) so state only updates in callbacks.
    const first = setTimeout(run, 0)
    const id = setInterval(run, POLL_MS)
    return () => {
      active = false
      clearTimeout(first)
      clearInterval(id)
    }
  }, [])

  async function toggle() {
    const next = !open
    setOpen(next)
    if (next && unread > 0) {
      await markNotificationsRead()
      setUnread(0)
      setItems((prev) => prev.map((n) => ({ ...n, read: true })))
    }
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        onClick={toggle}
        className="relative grid size-9 place-items-center rounded-full text-fg-muted hover:bg-surface-2 hover:text-fg"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="size-5">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-[0.6rem] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-card border border-border bg-surface shadow-lg">
          <div className="border-b border-border px-4 py-2.5">
            <p className="text-sm font-semibold text-fg">Notifications</p>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-fg-subtle">Nothing yet.</p>
            ) : (
              items.map((n) => {
                const inner = (
                  <div className={`flex gap-3 px-4 py-3 ${n.read ? '' : 'bg-surface-2/50'}`}>
                    <Avatar src={n.actorAvatar} name={n.actorName} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-fg">
                        <span className="font-semibold">{n.actorName}</span> {n.text}
                      </p>
                      <p className="text-xs text-fg-subtle">{relativeTime(n.createdAt)}</p>
                    </div>
                  </div>
                )
                return n.postId ? (
                  <Link key={n.id} href={`/${slug}/community/post/${n.postId}`} onClick={() => setOpen(false)}>
                    {inner}
                  </Link>
                ) : (
                  <div key={n.id}>{inner}</div>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
