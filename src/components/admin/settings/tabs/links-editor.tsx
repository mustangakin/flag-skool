'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react'
import {
  listClassroomLinkTargets,
  updateCommunitySettings,
  type ClassroomLinkTarget,
} from '@/actions/admin/community-settings'
import {
  classroomLinkPath,
  COMMUNITY_LINK_LABEL_MAX,
  communityLinksSchema,
  isInternalLink,
  MAX_COMMUNITY_LINKS,
  type CommunityLink,
} from '@/lib/community-links'
import { Button } from '@/components/ui/button'
import { fieldControlClasses } from '@/components/ui/field'

const LINK_EMOJIS = ['', '📣', '⚡', '📚', '🎥', '📅', '💬', '🔗', '⭐', '🎯'] as const

type Destination = 'web' | 'classroom'

/** Editable row. Classroom links keep the picked course/lesson so the selects can show them. */
type LinkDraft = {
  key: string
  emoji: string
  label: string
  destination: Destination
  webUrl: string
  courseSlug: string
  lessonId: string
}

let draftSeq = 0
const nextKey = () => `link-${++draftSeq}`

function toDraft(link: CommunityLink): LinkDraft {
  const base = { key: nextKey(), emoji: link.emoji ?? '', label: link.label }
  if (!isInternalLink(link.url)) {
    return { ...base, destination: 'web', webUrl: link.url, courseSlug: '', lessonId: '' }
  }
  const [, , courseSlug = '', lessonId = ''] = link.url.split('/')
  return { ...base, destination: 'classroom', webUrl: '', courseSlug, lessonId }
}

function toLink(draft: LinkDraft): CommunityLink {
  const url =
    draft.destination === 'web'
      ? draft.webUrl.trim()
      : draft.courseSlug
        ? classroomLinkPath(draft.courseSlug, draft.lessonId || null)
        : ''
  return { label: draft.label.trim(), url, ...(draft.emoji && { emoji: draft.emoji }) }
}

const EMPTY_DRAFT = (): LinkDraft => ({
  key: nextKey(),
  emoji: '📣',
  label: '',
  destination: 'web',
  webUrl: '',
  courseSlug: '',
  lessonId: '',
})

/** Admin editor for the sidebar card links (Start Here, …). Saves independently of the form above. */
export function LinksEditor({ initialLinks }: { initialLinks: CommunityLink[] }) {
  const [drafts, setDrafts] = useState<LinkDraft[]>(() => initialLinks.map(toDraft))
  const [courses, setCourses] = useState<ClassroomLinkTarget[]>([])
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  useEffect(() => {
    let active = true
    listClassroomLinkTargets().then((res) => {
      if (active && res.success) setCourses(res.value)
    })
    return () => {
      active = false
    }
  }, [])

  function update(key: string, patch: Partial<LinkDraft>) {
    setSaved(false)
    setDrafts((prev) => prev.map((d) => (d.key === key ? { ...d, ...patch } : d)))
  }

  function move(index: number, dir: -1 | 1) {
    setSaved(false)
    setDrafts((prev) => {
      const target = index + dir
      if (target < 0 || target >= prev.length) return prev
      const next = [...prev]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  function remove(key: string) {
    setSaved(false)
    setDrafts((prev) => prev.filter((d) => d.key !== key))
  }

  function save() {
    setError(null)
    setSaved(false)
    const parsed = communityLinksSchema.safeParse(drafts.map(toLink))
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check your links.')
      return
    }
    startTransition(async () => {
      const result = await updateCommunitySettings({ links: parsed.data })
      if (!result.success) {
        setError(result.error)
        return
      }
      setSaved(true)
      router.refresh()
    })
  }

  return (
    <section aria-labelledby="links-heading" className="space-y-3 border-t border-border pt-6">
      <div>
        <h3 id="links-heading" className="text-sm font-semibold text-fg">
          Sidebar links
        </h3>
        <p className="text-sm text-fg-muted">
          Shown under your description, like “Start Here”. Point them at a web page or a classroom lesson.
        </p>
      </div>

      {drafts.length > 0 && (
        <ul className="space-y-2">
          {drafts.map((draft, i) => (
            <li key={draft.key} className="space-y-2 rounded-card border border-border p-3">
              <div className="flex items-center gap-2">
                <div className="flex flex-col">
                  <button
                    type="button"
                    aria-label="Move link up"
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                    className="grid size-6 place-items-center rounded text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-30"
                  >
                    <ChevronUp size={16} aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label="Move link down"
                    disabled={i === drafts.length - 1}
                    onClick={() => move(i, 1)}
                    className="grid size-6 place-items-center rounded text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-30"
                  >
                    <ChevronDown size={16} aria-hidden />
                  </button>
                </div>
                {/* Width lives on a wrapper: fieldControlClasses' w-full would override a w-* on the select. */}
                <div className="w-16 shrink-0">
                  <select
                    aria-label="Link emoji"
                    value={draft.emoji}
                    onChange={(e) => update(draft.key, { emoji: e.target.value })}
                    className={`${fieldControlClasses} h-10 px-2 text-center md:text-sm`}
                  >
                    {LINK_EMOJIS.map((emoji) => (
                      <option key={emoji || 'none'} value={emoji}>
                        {emoji || '—'}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  aria-label="Link label"
                  placeholder="Start Here"
                  value={draft.label}
                  onChange={(e) => update(draft.key, { label: e.target.value.slice(0, COMMUNITY_LINK_LABEL_MAX) })}
                  className={`${fieldControlClasses} h-10 min-w-0 flex-1 px-3 md:text-sm`}
                />
                <button
                  type="button"
                  aria-label="Remove link"
                  onClick={() => remove(draft.key)}
                  className="grid size-9 shrink-0 place-items-center rounded-md text-fg-subtle transition-colors hover:bg-danger/10 hover:text-danger"
                >
                  <Trash2 size={16} aria-hidden />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 pl-8">
                <div className="w-36 shrink-0">
                  <select
                    aria-label="Link goes to"
                    value={draft.destination}
                    onChange={(e) => update(draft.key, { destination: e.target.value as Destination })}
                    className={`${fieldControlClasses} h-10 px-3 md:text-sm`}
                  >
                    <option value="web">Web page</option>
                    <option value="classroom">Classroom</option>
                  </select>
                </div>

                {draft.destination === 'web' ? (
                  <input
                    aria-label="Web address"
                    type="url"
                    inputMode="url"
                    placeholder="https://"
                    value={draft.webUrl}
                    onChange={(e) => update(draft.key, { webUrl: e.target.value })}
                    className={`${fieldControlClasses} h-10 min-w-0 flex-1 px-3 md:text-sm`}
                  />
                ) : (
                  <ClassroomPicker
                    courses={courses}
                    courseSlug={draft.courseSlug}
                    lessonId={draft.lessonId}
                    onChange={(courseSlug, lessonId) => update(draft.key, { courseSlug, lessonId })}
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={drafts.length >= MAX_COMMUNITY_LINKS}
          onClick={() => {
            setSaved(false)
            setDrafts((prev) => [...prev, EMPTY_DRAFT()])
          }}
        >
          <Plus size={16} aria-hidden />
          Add link
        </Button>
        <div className="flex items-center gap-3">
          {saved && (
            <span role="status" className="text-sm text-success">
              Links saved.
            </span>
          )}
          <Button size="sm" onClick={save} isLoading={isPending}>
            Save links
          </Button>
        </div>
      </div>
    </section>
  )
}

function ClassroomPicker({
  courses,
  courseSlug,
  lessonId,
  onChange,
}: {
  courses: ClassroomLinkTarget[]
  courseSlug: string
  lessonId: string
  onChange: (courseSlug: string, lessonId: string) => void
}) {
  if (courses.length === 0) {
    return <p className="text-sm text-fg-subtle">Publish a course first to link to it.</p>
  }
  const course = courses.find((c) => c.slug === courseSlug)

  return (
    <>
      <select
        aria-label="Course"
        value={courseSlug}
        onChange={(e) => onChange(e.target.value, '')}
        className={`${fieldControlClasses} h-10 min-w-0 flex-1 px-3 md:text-sm`}
      >
        <option value="">Choose a course…</option>
        {courses.map((c) => (
          <option key={c.slug} value={c.slug}>
            {c.title}
          </option>
        ))}
      </select>
      {course && course.lessons.length > 0 && (
        <select
          aria-label="Lesson"
          value={lessonId}
          onChange={(e) => onChange(courseSlug, e.target.value)}
          className={`${fieldControlClasses} h-10 min-w-0 flex-1 px-3 md:text-sm`}
        >
          <option value="">Whole course</option>
          {course.lessons.map((l) => (
            <option key={l.id} value={l.id}>
              {l.title}
            </option>
          ))}
        </select>
      )}
    </>
  )
}
