'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { getMessages, sendMessage, type ChatMessageView, type ThreadSummary } from '@/actions/chat'
import { Avatar } from '@/components/ui/avatar'
import { ChevronLeft, MessageCircle, SendHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { dayKeyInTz, formatDayDivider, formatTimeInTz } from '@/lib/dates'
import { fieldControlClasses } from '@/components/ui/field'

const POLL_MS = 5000

type ChatViewProps = {
  threads: ThreadSummary[]
  initialThreadId: string | null
  timeZone: string
}

export function ChatView({ threads, initialThreadId, timeZone }: ChatViewProps) {
  const [activeId, setActiveId] = useState<string | null>(initialThreadId ?? threads[0]?.id ?? null)
  const [messages, setMessages] = useState<ChatMessageView[]>([])
  // Phones show one pane at a time: the list, or the open conversation.
  const [mobilePane, setMobilePane] = useState<'list' | 'thread'>(initialThreadId ? 'thread' : 'list')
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
    <div className="grid h-[calc(100dvh-19rem)] min-h-96 grid-cols-1 overflow-hidden rounded-card border border-border bg-surface md:h-[calc(100vh-16rem)] md:grid-cols-[280px_1fr]">
      <aside
        aria-label="Conversations"
        className={`${mobilePane === 'list' ? 'block' : 'hidden'} overflow-y-auto border-border md:block md:border-r`}
      >
        {threads.length === 0 ? (
          <EmptyState
            icon={MessageCircle}
            title="No conversations yet"
            description="Open someone's card on the Members page and choose Chat."
          />
        ) : (
          threads.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-current={t.id === activeId ? 'true' : undefined}
              onClick={() => {
                setActiveId(t.id)
                setMobilePane('thread')
              }}
              className={`flex min-h-16 w-full items-center gap-3 border-b border-border px-3 py-2.5 text-left transition-colors ${
                t.id === activeId ? 'md:bg-surface-2' : 'hover:bg-surface-2'
              }`}
            >
              <Avatar src={t.otherAvatar} name={t.otherName} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-fg">{t.otherName}</p>
                {t.lastMessage && <p className="truncate text-sm text-fg-muted">{t.lastMessage}</p>}
              </div>
              {t.unread > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-caption font-semibold tabular-nums text-accent-fg">
                  {t.unread}
                  <span className="sr-only"> unread</span>
                </span>
              )}
            </button>
          ))
        )}
      </aside>

      <section className={`${mobilePane === 'thread' ? 'flex' : 'hidden'} min-h-0 min-w-0 flex-col md:flex`}>
        {activeThread ? (
          <>
            <header className="flex items-center gap-2 border-b border-border px-2 py-2.5 md:gap-3 md:px-3">
              <button
                type="button"
                aria-label="Back to conversations"
                onClick={() => setMobilePane('list')}
                className="grid size-9 place-items-center rounded-lg text-fg-muted hover:bg-surface-2 hover:text-fg md:hidden"
              >
                <ChevronLeft size={20} aria-hidden />
              </button>
              <Avatar src={activeThread.otherAvatar} name={activeThread.otherName} size="sm" />
              <p className="text-sm font-semibold text-fg">{activeThread.otherName}</p>
            </header>

            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {messages.map((m, i) => {
                const dayKey = dayKeyInTz(new Date(m.createdAt), timeZone)
                const prevDayKey = i > 0 ? dayKeyInTz(new Date(messages[i - 1].createdAt), timeZone) : null
                const showDivider = dayKey !== prevDayKey
                return (
                  <div key={m.id}>
                    {showDivider && (
                      <div className="flex justify-center py-2">
                        <span className="rounded-full bg-surface-2 px-3 py-1 text-xs text-fg-subtle">
                          {formatDayDivider(new Date(m.createdAt), timeZone)}
                        </span>
                      </div>
                    )}
                    <div className={`flex ${m.mine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${
                          m.mine ? 'rounded-br-md bg-fg text-bg' : 'rounded-bl-md bg-surface-2 text-fg'
                        }`}
                      >
                        <p className="whitespace-pre-line">{m.body}</p>
                        <p className={`mt-0.5 text-[0.6875rem] ${m.mine ? 'text-bg/70' : 'text-fg-subtle'}`}>
                          {formatTimeInTz(new Date(m.createdAt), timeZone)}
                        </p>
                      </div>
                    </div>
                  </div>
                )
              })}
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
                aria-label="Message"
                className={`${fieldControlClasses} max-h-32 flex-1 resize-none px-3 py-2 md:text-sm`}
              />
              <Button onClick={submit} isLoading={isPending} disabled={body.trim().length === 0} aria-label="Send">
                <SendHorizontal size={18} aria-hidden />
                <span className="hidden sm:inline">Send</span>
              </Button>
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <EmptyState icon={MessageCircle} title="Pick a conversation" description="Your messages show up here." />
          </div>
        )}
      </section>
    </div>
  )
}
