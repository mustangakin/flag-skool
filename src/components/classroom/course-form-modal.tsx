'use client'

import { useRef, useState, useTransition } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import {
  createCommunityCourse,
  updateCommunityCourse,
  uploadCourseCover,
} from '@/actions/admin/courses'
import { ACCESS_TYPES, ACCESS_TYPE_META, type AccessType } from '@/lib/validations/admin-course'
import { levelName } from '@/lib/gamification'
import { Button } from '@/components/ui/button'
import { Toggle } from '@/components/admin/settings/settings-ui'

export type CourseFormValues = {
  id?: string
  title: string
  description: string
  accessType: AccessType
  unlockLevel: number
  priceNgn: number
  unlockAfterDays: number
  coverUrl: string | null
  published: boolean
}

const BLANK: CourseFormValues = {
  title: '',
  description: '',
  accessType: 'open',
  unlockLevel: 2,
  priceNgn: 0,
  unlockAfterDays: 7,
  coverUrl: null,
  published: false,
}

export function CourseFormModal({
  initial,
  onClose,
}: {
  initial?: CourseFormValues
  onClose: () => void
}) {
  const [values, setValues] = useState<CourseFormValues>(initial ?? BLANK)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [isPending, startTransition] = useTransition()
  const fileRef = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const isEdit = Boolean(initial?.id)

  function set<K extends keyof CourseFormValues>(key: K, value: CourseFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }))
  }

  async function handleCover(file: File) {
    setError(null)
    setUploading(true)
    const fd = new FormData()
    fd.set('file', file)
    const res = await uploadCourseCover(fd)
    setUploading(false)
    if (res.success) set('coverUrl', res.url)
    else setError(res.error)
  }

  function submit() {
    setError(null)
    const payload = {
      title: values.title.trim(),
      description: values.description.trim(),
      accessType: values.accessType,
      unlockLevel: values.unlockLevel,
      priceNgn: values.priceNgn,
      unlockAfterDays: values.unlockAfterDays,
      coverUrl: values.coverUrl,
      published: values.published,
    }

    startTransition(async () => {
      const res = isEdit
        ? await updateCommunityCourse(initial!.id!, payload)
        : await createCommunityCourse(payload)
      if (!res.success) {
        setError(res.error)
        return
      }
      router.refresh()
      onClose()
    })
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-3 sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? 'Edit course' : 'Add course'}
        className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-card border border-border bg-surface shadow-pop"
      >
        <header className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 className="font-bold text-fg">{isEdit ? 'Edit course' : 'Add course'}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-full text-fg-subtle hover:bg-surface-2 hover:text-fg"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-5">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="relative h-20 w-32 shrink-0 overflow-hidden rounded-lg border border-dashed border-border-strong bg-surface-2 text-xs font-medium text-link hover:bg-surface-3"
            >
              {values.coverUrl ? (
                <Image src={values.coverUrl} alt="" fill className="object-cover" sizes="128px" />
              ) : (
                <span className="grid h-full w-full place-items-center">
                  {uploading ? 'Uploading…' : 'Add cover'}
                </span>
              )}
            </button>
            <div>
              <p className="text-sm font-semibold text-fg">Cover image</p>
              <p className="text-xs text-fg-subtle">Recommended 16:9, under 5 MB.</p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void handleCover(f)
              }}
            />
          </div>

          <label className="block">
            <span className="mb-1.5 flex items-center justify-between text-xs font-medium text-fg-muted">
              Course name <span className="text-fg-subtle">{values.title.length} / 120</span>
            </span>
            <input
              autoFocus
              value={values.title}
              onChange={(e) => set('title', e.target.value.slice(0, 120))}
              placeholder="e.g. Land your first freelance client"
              className="h-11 w-full rounded-xl border border-border bg-surface-2 px-4 text-sm text-fg focus:border-accent focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 flex items-center justify-between text-xs font-medium text-fg-muted">
              Description <span className="text-fg-subtle">{values.description.length} / 2000</span>
            </span>
            <textarea
              value={values.description}
              onChange={(e) => set('description', e.target.value.slice(0, 2000))}
              rows={3}
              placeholder="What will members learn?"
              className="w-full resize-y rounded-xl border border-border bg-surface-2 px-4 py-3 text-sm text-fg focus:border-accent focus:outline-none"
            />
          </label>

          <div>
            <p className="mb-2 text-xs font-medium text-fg-muted">Who can access this course?</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {ACCESS_TYPES.map((type) => {
                const meta = ACCESS_TYPE_META[type]
                const active = values.accessType === type
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => set('accessType', type)}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      active ? 'border-link ring-1 ring-link' : 'border-border hover:bg-surface-2'
                    }`}
                  >
                    <p className="text-sm font-semibold text-fg">
                      {meta.icon} {meta.title}
                    </p>
                    <p className="mt-0.5 text-xs text-fg-subtle">{meta.description}</p>
                  </button>
                )
              })}
            </div>
          </div>

          {values.accessType === 'level' && (
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-fg-muted">Unlocks at level</span>
              <select
                value={values.unlockLevel}
                onChange={(e) => set('unlockLevel', Number(e.target.value))}
                className="h-11 w-full rounded-xl border border-border bg-surface-2 px-3 text-sm text-fg focus:border-accent focus:outline-none"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((l) => (
                  <option key={l} value={l}>
                    Level {l} — {levelName(l)}
                  </option>
                ))}
              </select>
            </label>
          )}

          {values.accessType === 'buy' && (
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-fg-muted">Price</span>
              <div className="flex items-center rounded-xl border border-border bg-surface-2 focus-within:border-accent">
                <span className="pl-4 pr-2 text-sm font-semibold text-fg-subtle">₦</span>
                <input
                  inputMode="numeric"
                  value={values.priceNgn || ''}
                  onChange={(e) => set('priceNgn', Number(e.target.value.replace(/[^0-9]/g, '') || 0))}
                  placeholder="0"
                  className="h-11 w-full bg-transparent pr-4 text-sm text-fg focus:outline-none"
                />
              </div>
            </label>
          )}

          {values.accessType === 'time' && (
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-fg-muted">Unlocks after joining</span>
              <div className="flex items-center rounded-xl border border-border bg-surface-2 focus-within:border-accent">
                <input
                  inputMode="numeric"
                  value={values.unlockAfterDays || ''}
                  onChange={(e) => set('unlockAfterDays', Number(e.target.value.replace(/[^0-9]/g, '') || 0))}
                  className="h-11 w-full bg-transparent px-4 text-sm text-fg focus:outline-none"
                />
                <span className="pr-4 text-sm text-fg-subtle">days</span>
              </div>
            </label>
          )}

          <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-surface-2 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-fg">Published</p>
              <p className="text-xs text-fg-subtle">
                {values.published ? 'Visible to members.' : 'Only admins can see this course.'}
              </p>
            </div>
            <Toggle checked={values.published} onChange={(v) => set('published', v)} label="Published" />
          </div>

          {error && <p className="text-sm text-danger">{error}</p>}
        </div>

        <footer className="flex justify-end gap-2 border-t border-border px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-semibold text-fg-muted hover:bg-surface-2"
          >
            Cancel
          </button>
          <Button onClick={submit} isLoading={isPending}>
            {isEdit ? 'Save changes' : 'Create course'}
          </Button>
        </footer>
      </div>
    </div>
  )
}
