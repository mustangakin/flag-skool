'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { createCourse, updateCourse, publishCourse, deleteCourse } from '@/actions/courses'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { COURSE_CATEGORIES } from '@/lib/validations/course'
import { slugify, formatNaira } from '@/lib/utils'
import type { Course } from '@/types/database'

type CourseFormProps =
  | { mode: 'create' }
  | { mode: 'edit'; course: Course }

const CATEGORY_OPTIONS = COURSE_CATEGORIES.map((c) => ({ value: c, label: c }))

export function CourseForm(props: CourseFormProps) {
  const isEdit = props.mode === 'edit'
  const course = isEdit ? props.course : null

  const boundUpdate = isEdit
    ? updateCourse.bind(null, course!.id)
    : null

  const action = isEdit ? boundUpdate! : createCourse
  const [state, formAction, isPending] = useActionState(action, null)

  const titleRef = useRef<HTMLInputElement>(null)
  const [slugValue, setSlugValue] = useState(course?.slug ?? '')

  const [publishState, setPublishState] = useState<{ error?: Record<string, string[]> } | null>(null)
  const [isPublishing, setIsPublishing] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  // Auto-fill slug from title on create
  useEffect(() => {
    if (!isEdit && titleRef.current) {
      const handler = () => setSlugValue(slugify(titleRef.current?.value ?? ''))
      titleRef.current.addEventListener('input', handler)
      return () => titleRef.current?.removeEventListener('input', handler)
    }
  }, [isEdit])

  const handlePublish = async () => {
    if (!course) return
    setIsPublishing(true)
    const result = await publishCourse(course.id)
    setPublishState(result)
    setIsPublishing(false)
  }

  const handleDelete = async () => {
    if (!course) return
    if (!window.confirm('Delete this course? This cannot be undone.')) return
    setIsDeleting(true)
    await deleteCourse(course.id)
  }

  const formError = state?.error?.form?.[0] ?? publishState?.error?.form?.[0]

  return (
    <div className="space-y-6">
      {formError && (
        <div role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {formError}
        </div>
      )}

      <form action={formAction} className="space-y-5">
        <Input
          ref={titleRef}
          label="Course title"
          name="title"
          defaultValue={course?.title}
          placeholder="e.g. Content Creation Masterclass"
          error={state?.error?.title}
          required
        />

        <Input
          label="Slug"
          name="slug"
          value={slugValue}
          onChange={(e) => setSlugValue(e.target.value)}
          placeholder="content-creation-masterclass"
          hint="Used in the course URL. Lowercase letters, numbers, and hyphens only."
          error={state?.error?.slug}
        />

        <Textarea
          label="Description"
          name="description"
          defaultValue={course?.description}
          placeholder="What will students learn? Who is this course for?"
          error={state?.error?.description}
          required
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Price (₦)"
            name="price_ngn"
            type="number"
            min={0}
            step={500}
            defaultValue={course ? course.price_ngn / 100 : undefined}
            placeholder="15000"
            hint={course ? `Currently ${formatNaira(course.price_ngn)}` : 'Enter amount in Naira'}
            error={state?.error?.price_ngn}
            required
          />

          <Select
            label="Category"
            name="category"
            options={CATEGORY_OPTIONS}
            defaultValue={course?.category ?? ''}
            placeholder="Select a category"
            error={state?.error?.category}
          />
        </div>

        <Input
          label="Unlock at level"
          name="unlock_level"
          type="number"
          min={1}
          max={9}
          step={1}
          defaultValue={course?.unlock_level ?? 1}
          hint="Members must reach this level (1–9) to open the course. 1 = open to everyone."
          error={state?.error?.unlock_level}
        />

        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-fg-muted">
            Thumbnail image
          </label>
          {course?.thumbnail_url && (
            <img
              src={course.thumbnail_url}
              alt="Current thumbnail"
              className="h-32 w-56 rounded-xl object-cover border border-border"
            />
          )}
          <input
            name="thumbnail"
            type="file"
            accept="image/*"
            className="rounded-xl border border-border bg-surface-2/60 px-4 py-2.5 text-sm text-fg-muted file:mr-4 file:rounded-lg file:border-0 file:bg-accent/10 file:px-3 file:py-1 file:text-xs file:font-medium file:text-accent hover:file:bg-accent/20"
          />
          {state?.error?.thumbnail && (
            <p className="text-xs text-danger">{state.error.thumbnail[0]}</p>
          )}
        </div>

        <div className="flex items-center justify-between pt-2">
          <Button type="submit" isLoading={isPending}>
            {isEdit ? 'Save changes' : 'Create course'}
          </Button>

          {isEdit && (
            <div className="flex items-center gap-3">
              {course!.status !== 'published' && (
                <Button
                  type="button"
                  variant="secondary"
                  isLoading={isPublishing}
                  onClick={handlePublish}
                >
                  Publish
                </Button>
              )}
              {course!.status === 'published' && (
                <Badge variant="published" />
              )}
              <Button
                type="button"
                variant="ghost"
                isLoading={isDeleting}
                onClick={handleDelete}
                className="text-danger hover:text-danger hover:bg-danger/10"
              >
                Delete
              </Button>
            </div>
          )}
        </div>
      </form>
    </div>
  )
}
