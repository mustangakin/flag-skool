'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Bell, Sparkles } from 'lucide-react'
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
      const { items: next, unread: u } = await getNotifications(slug)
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
  }, [slug])

  async function toggle() {
    const next = !open
    setOpen(next)
    if (next && unread > 0) {
      await markNotificationsRead(slug)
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
        className="relative grid size-10 place-items-center rounded-full text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
      >
        <Bell aria-hidden />
        {unread > 0 && (
          <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[0.625rem] font-semibold leading-none text-accent-fg tabular-nums ring-2 ring-bg">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-card border border-border bg-surface shadow-pop">
          <div className="border-b border-border px-4 py-3">
            <p className="text-sm font-semibold text-fg">Notifications</p>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-fg-muted">Replies, mentions and new followers show up here.</p>
            ) : (
              items.map((n) => {
                const inner = (
                  <div className="relative flex gap-3 px-4 py-3 transition-colors hover:bg-surface-2">
                    {!n.read && (
                      <span aria-label="Unread" className="absolute left-1.5 top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-accent" />
                    )}
                    {n.actorIsAgent ? (
                      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-fg text-bg">
                        <Sparkles size={16} />
                      </span>
                    ) : (
                      <Avatar src={n.actorAvatar} name={n.actorName} size="sm" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-fg">
                        <span className="font-semibold">{n.actorName}</span> {n.text}
                      </p>
                      <p className="mt-0.5 text-caption text-fg-subtle">{relativeTime(n.createdAt)}</p>
                    </div>
                  </div>
                )
                return n.href ? (
                  <Link key={n.id} href={n.href} onClick={() => setOpen(false)}>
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
