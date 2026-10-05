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
import { CreditCard, Globe, Hourglass, ImagePlus, Lock, Trophy, X, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ChoiceCard } from '@/components/ui/choice-card'
import { fieldAffixClasses, fieldAffixInputClasses, fieldLabelClasses } from '@/components/ui/field'
import { Toggle } from '@/components/admin/settings/settings-ui'
import { fieldControlClasses } from '@/components/ui/field'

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

const ACCESS_ICONS: Record<AccessType, LucideIcon> = {
  open: Globe,
  level: Trophy,
  buy: CreditCard,
  time: Hourglass,
  private: Lock,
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
  canSetPrices,
}: {
  initial?: CourseFormValues
  onClose: () => void
  /** Only the owner sets prices: admins can't make a course paid, free, or repriced. */
  canSetPrices: boolean
}) {
  const [values, setValues] = useState<CourseFormValues>(initial ?? BLANK)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [isPending, startTransition] = useTransition()
  const fileRef = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const isEdit = Boolean(initial?.id)
  const isPaidLocked = !canSetPrices && initial?.accessType === 'buy'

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
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 sm:items-center sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? 'Edit course' : 'Add course'}
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-border bg-surface shadow-modal sm:max-h-[88vh] sm:rounded-2xl"
      >
        <header className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h2 className="text-title-sm font-semibold text-fg">{isEdit ? 'Edit course' : 'Add course'}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="grid size-9 place-items-center rounded-lg text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <X size={20} aria-hidden />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="relative h-20 w-32 shrink-0 overflow-hidden rounded-lg border border-dashed border-input bg-surface-2 text-caption font-medium text-fg-muted transition-colors hover:border-fg-subtle hover:text-fg"
            >
              {values.coverUrl ? (
                <Image src={values.coverUrl} alt="" fill className="object-cover" sizes="128px" />
              ) : (
                <span className="flex h-full w-full flex-col items-center justify-center gap-1">
                  <ImagePlus size={18} aria-hidden />
                  {uploading ? 'Uploading…' : 'Add cover'}
                </span>
              )}
            </button>
            <div>
              <p className="text-sm font-semibold text-fg">Cover image</p>
              <p className="text-caption text-fg-subtle">Recommended 16:9, under 5 MB.</p>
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
            <span className={`${fieldLabelClasses} mb-1.5 flex items-center justify-between`}>
              Course name <span className="text-caption font-normal tabular-nums text-fg-subtle">{values.title.length} / 120</span>
            </span>
            <input
              autoFocus
              value={values.title}
              onChange={(e) => set('title', e.target.value.slice(0, 120))}
              placeholder="e.g. Land your first freelance client"
              className={`${fieldControlClasses} h-11 w-full px-4 md:text-sm`}
            />
          </label>

          <label className="block">
            <span className={`${fieldLabelClasses} mb-1.5 flex items-center justify-between`}>
              Description <span className="text-caption font-normal tabular-nums text-fg-subtle">{values.description.length} / 2000</span>
            </span>
            <textarea
              value={values.description}
              onChange={(e) => set('description', e.target.value.slice(0, 2000))}
              rows={3}
              placeholder="What will members learn?"
              className={`${fieldControlClasses} w-full resize-y px-4 py-3 md:text-sm`}
            />
          </label>

          <div>
            <p id="course-access-label" className={`${fieldLabelClasses} mb-2`}>Who can access this course?</p>
            <div role="radiogroup" aria-labelledby="course-access-label" className="grid gap-2 sm:grid-cols-2">
              {ACCESS_TYPES.map((type) => {
                const meta = ACCESS_TYPE_META[type]
                return (
                  <ChoiceCard
                    key={type}
                    icon={ACCESS_ICONS[type]}
                    title={meta.title}
                    description={meta.description}
                    selected={values.accessType === type}
                    onSelect={() => set('accessType', type)}
                    disabled={!canSetPrices && (isPaidLocked ? type !== 'buy' : type === 'buy')}
                  />
                )
              })}
            </div>
            {!canSetPrices && (
              <p className="mt-2 text-sm text-fg-subtle">Only the community owner can set or change course prices.</p>
            )}
          </div>

          {values.accessType === 'level' && (
            <label className="block">
              <span className={`${fieldLabelClasses} mb-1.5 block`}>Unlocks at level</span>
              <select
                value={values.unlockLevel}
                onChange={(e) => set('unlockLevel', Number(e.target.value))}
                className={`${fieldControlClasses} h-11 w-full px-3 md:text-sm`}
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
              <span className={`${fieldLabelClasses} mb-1.5 block`}>Price</span>
              <div className={fieldAffixClasses}>
                <span className="pl-3 pr-1.5 text-fg-muted">₦</span>
                <input
                  inputMode="numeric"
                  value={values.priceNgn || ''}
                  onChange={(e) => set('priceNgn', Number(e.target.value.replace(/[^0-9]/g, '') || 0))}
                  readOnly={!canSetPrices}
                  placeholder="0"
                  className={`${fieldAffixInputClasses} pr-3`}
                />
              </div>
            </label>
          )}

          {values.accessType === 'time' && (
            <label className="block">
              <span className={`${fieldLabelClasses} mb-1.5 block`}>Unlocks after joining</span>
              <div className={fieldAffixClasses}>
                <input
                  inputMode="numeric"
                  value={values.unlockAfterDays || ''}
                  onChange={(e) => set('unlockAfterDays', Number(e.target.value.replace(/[^0-9]/g, '') || 0))}
                  className={`${fieldAffixInputClasses} px-3`}
                />
                <span className="pr-3 text-sm text-fg-muted">days</span>
              </div>
            </label>
          )}

          <div className="flex items-center justify-between gap-4 rounded-card border border-border px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-fg">Published</p>
              <p className="text-sm text-fg-muted">
                {values.published ? 'Visible to members.' : 'Only admins can see this course.'}
              </p>
            </div>
            <Toggle checked={values.published} onChange={(v) => set('published', v)} label="Published" />
          </div>

          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        </div>

        <footer className="flex justify-end gap-2 border-t border-border px-5 py-3.5">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} isLoading={isPending}>
            {isEdit ? 'Save changes' : 'Create course'}
          </Button>
        </footer>
      </div>
    </div>
  )
}
