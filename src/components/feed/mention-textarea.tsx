'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent, type Ref, type TextareaHTMLAttributes } from 'react'
import { Sparkles } from 'lucide-react'
import { searchMentionCandidates, type MentionCandidate } from '@/actions/mentions'
import { activeMentionQuery, insertMention } from '@/lib/mentions'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'

const SEARCH_DEBOUNCE_MS = 150

type MentionTextareaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> & {
  value: string
  onValueChange: (value: string) => void
  ref?: Ref<HTMLTextAreaElement>
}

/**
 * A textarea with @mention autocomplete. Typing `@` lists matching community
 * members (and Co-Host, when the community has it on). Arrow keys move,
 * Enter or Tab inserts, Escape closes.
 */
export function MentionTextarea({ value, onValueChange, ref, onKeyDown, ...rest }: MentionTextareaProps) {
  const innerRef = useRef<HTMLTextAreaElement | null>(null)
  const listId = useId()
  const [active, setActive] = useState<{ query: string; start: number } | null>(null)
  const [candidates, setCandidates] = useState<MentionCandidate[]>([])
  const [highlight, setHighlight] = useState(0)
  const requestId = useRef(0)

  const open = active !== null && candidates.length > 0

  useEffect(() => {
    if (!active) return
    const id = ++requestId.current
    const timer = setTimeout(async () => {
      const results = await searchMentionCandidates(active.query)
      if (id !== requestId.current) return
      setCandidates(results)
      setHighlight(0)
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [active])

  function setRefs(el: HTMLTextAreaElement | null) {
    innerRef.current = el
    if (typeof ref === 'function') ref(el)
    else if (ref) (ref as { current: HTMLTextAreaElement | null }).current = el
  }

  function sync(text: string, caret: number) {
    const next = activeMentionQuery(text, caret)
    setActive(next)
    if (!next) setCandidates([])
  }

  function choose(candidate: MentionCandidate) {
    if (!active) return
    const result = insertMention(value, active, candidate.handle)
    onValueChange(result.text)
    setActive(null)
    setCandidates([])
    requestAnimationFrame(() => {
      const el = innerRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(result.caret, result.caret)
    })
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const step = e.key === 'ArrowDown' ? 1 : -1
        setHighlight((h) => (h + step + candidates.length) % candidates.length)
        return
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault()
        choose(candidates[highlight])
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        setActive(null)
        setCandidates([])
        return
      }
    }
    onKeyDown?.(e)
  }

  return (
    <div className="relative">
      <textarea
        {...rest}
        ref={setRefs}
        value={value}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${highlight}` : undefined}
        onChange={(e) => {
          onValueChange(e.target.value)
          sync(e.target.value, e.target.selectionStart ?? e.target.value.length)
        }}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          // Let a click on an option land before the list closes.
          setTimeout(() => setActive(null), 120)
        }}
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Mention someone"
          className="absolute left-0 right-0 top-full z-50 mt-1 max-h-72 overflow-y-auto rounded-card border border-border bg-surface py-1 shadow-pop"
        >
          {candidates.map((c, i) => (
            <li
              key={`${c.kind}-${c.handle}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === highlight}
              onMouseDown={(e) => {
                e.preventDefault()
                choose(c)
              }}
              onMouseEnter={() => setHighlight(i)}
              className={`flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 ${i === highlight ? 'bg-surface-2' : ''}`}
            >
              {c.kind === 'agent' ? (
                <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-fg text-bg">
                  <Sparkles size={16} />
                </span>
              ) : (
                <Avatar src={c.avatarUrl} name={c.name} size="sm" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-fg">{c.name}</span>
                <span className="block truncate text-caption text-fg-subtle">@{c.handle}</span>
              </span>
              {c.kind === 'agent' && <Badge>AI</Badge>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
