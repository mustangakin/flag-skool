'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { getMessages, sendMessage, type ChatMessageView, type ThreadSummary } from '@/actions/chat'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { relativeTime } from '@/lib/time'

const POLL_MS = 5000

type ChatViewProps = {
  threads: ThreadSummary[]
  initialThreadId: string | null
}

export function ChatView({ threads, initialThreadId }: ChatViewProps) {
  const [activeId, setActiveId] = useState<string | null>(initialThreadId ?? threads[0]?.id ?? null)
  const [messages, setMessages] = useState<ChatMessageView[]>([])
  const [body, setBody] = useState('')
  const [isPending, startTransition] = useTransition()
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!activeId) return
    let active = true
    async function load() {
      const msgs = await getMessages(activeId as string)
      if (active) setMessages(msgs)
    }
    const first = setTimeout(load, 0)
    const id = setInterval(load, POLL_MS)
    return () => {
      active = false
      clearTimeout(first)
      clearInterval(id)
    }
  }, [activeId])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages])

  const activeThread = threads.find((t) => t.id === activeId) ?? null

  function submit() {
    if (!activeId || body.trim().length === 0) return
    const text = body
    setBody('')
    startTransition(async () => {
      const result = await sendMessage(activeId, text)
      if (result.success) {
        const msgs = await getMessages(activeId)
        setMessages(msgs)
      }
    })
  }

  return (
    <div className="grid h-[calc(100vh-10rem)] grid-cols-1 overflow-hidden rounded-card border border-border bg-surface md:grid-cols-[280px_1fr]">
      <aside className="hidden overflow-y-auto border-r border-border md:block">
        {threads.length === 0 ? (
          <p className="p-4 text-sm text-fg-subtle">No conversations yet. Message someone from Members.</p>
        ) : (
          threads.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveId(t.id)}
              className={`flex w-full items-center gap-3 border-b border-border p-3 text-left transition-colors ${
                t.id === activeId ? 'bg-surface-2' : 'hover:bg-surface-2/60'
              }`}
            >
              <Avatar src={t.otherAvatar} name={t.otherName} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-fg">{t.otherName}</p>
                {t.lastMessage && <p className="truncate text-xs text-fg-subtle">{t.lastMessage}</p>}
              </div>
              {t.unread > 0 && (
                <span className="rounded-full bg-danger px-1.5 text-xs font-bold text-white">{t.unread}</span>
              )}
            </button>
          ))
        )}
      </aside>

      <section className="flex min-w-0 flex-col">
        {activeThread ? (
          <>
            <header className="flex items-center gap-3 border-b border-border p-3">
              <Avatar src={activeThread.otherAvatar} name={activeThread.otherName} size="sm" />
              <p className="text-sm font-semibold text-fg">{activeThread.otherName}</p>
            </header>

            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {messages.map((m) => (
                <div key={m.id} className={`flex ${m.mine ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${
                      m.mine ? 'bg-accent text-accent-fg' : 'bg-surface-2 text-fg'
                    }`}
                  >
                    <p className="whitespace-pre-line">{m.body}</p>
                    <p className={`mt-0.5 text-[0.65rem] ${m.mine ? 'text-accent-fg/70' : 'text-fg-subtle'}`}>
                      {relativeTime(m.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
              <div ref={endRef} />
            </div>

            <div className="flex items-end gap-2 border-t border-border p-3">
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    submit()
                  }
                }}
                rows={1}
                placeholder="Type a message…"
                className="max-h-32 flex-1 resize-none rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-fg placeholder:text-fg-subtle focus:border-accent focus:outline-none"
              />
              <Button size="sm" onClick={submit} isLoading={isPending} disabled={body.trim().length === 0}>
                Send
              </Button>
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-sm text-fg-subtle">
            Select a conversation
          </div>
        )}
      </section>
    </div>
  )
}
