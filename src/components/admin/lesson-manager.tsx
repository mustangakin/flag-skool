'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  createModule, updateModule, deleteModule, reorderModules,
} from '@/actions/modules'
import {
  createLesson, updateLesson, deleteLesson, reorderLessons,
} from '@/actions/lessons'
import { publishCourse } from '@/actions/courses'
import { VideoUploader } from './video-uploader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { CourseStatus } from '@/types/database'

type LessonRow = {
  id: string
  title: string
  is_preview: boolean
  sort_order: number
  video_storage_path: string | null
}

type ModuleRow = {
  id: string
  title: string
  sort_order: number
  lessons: LessonRow[]
}

type Props = {
  courseId: string
  initialModules: ModuleRow[]
  courseStatus: CourseStatus
}

export function LessonManager({ courseId, initialModules, courseStatus }: Props) {
  const router = useRouter()
  const [modules, setModules] = useState<ModuleRow[]>(initialModules)
  const [isPending, startTransition] = useTransition()

  // Module form state
  const [newModuleTitle, setNewModuleTitle] = useState('')
  const [moduleError, setModuleError] = useState('')

  // Lesson form state — keyed by moduleId
  const [newLessonTitles, setNewLessonTitles] = useState<Record<string, string>>({})
  const [lessonErrors, setLessonErrors] = useState<Record<string, string>>({})

  // Inline edit state
  const [editingModuleId, setEditingModuleId] = useState<string | null>(null)
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')

  // Publish
  const [publishError, setPublishError] = useState('')
  const [isPublishing, setIsPublishing] = useState(false)

  const refresh = () => router.refresh()

  // ── Modules ──────────────────────────────────────────────

  const handleAddModule = () => {
    if (!newModuleTitle.trim()) return
    setModuleError('')
    startTransition(async () => {
      const result = await createModule(courseId, newModuleTitle.trim())
      if (result?.error) {
        setModuleError(result.error.title?.[0] ?? result.error.form?.[0] ?? 'Error')
      } else {
        setNewModuleTitle('')
        refresh()
      }
    })
  }

  const handleUpdateModule = (id: string) => {
    startTransition(async () => {
      await updateModule(id, editValue)
      setEditingModuleId(null)
      refresh()
    })
  }

  const handleDeleteModule = (id: string) => {
    if (!window.confirm('Delete this module and all its lessons?')) return
    startTransition(async () => {
      await deleteModule(id)
      refresh()
    })
  }

  const handleMoveModule = (index: number, direction: 'up' | 'down') => {
    const next = [...modules]
    const swap = direction === 'up' ? index - 1 : index + 1
    if (swap < 0 || swap >= next.length) return
    ;[next[index], next[swap]] = [next[swap], next[index]]
    setModules(next)
    startTransition(async () => {
      await reorderModules(courseId, next.map((m) => m.id))
    })
  }

  // ── Lessons ──────────────────────────────────────────────

  const handleAddLesson = (moduleId: string) => {
    const title = newLessonTitles[moduleId]?.trim()
    if (!title) return
    setLessonErrors((p) => ({ ...p, [moduleId]: '' }))
    startTransition(async () => {
      const result = await createLesson(moduleId, { title })
      if (result?.error) {
        setLessonErrors((p) => ({
          ...p,
          [moduleId]: result.error?.title?.[0] ?? result.error?.form?.[0] ?? 'Error',
        }))
      } else {
        setNewLessonTitles((p) => ({ ...p, [moduleId]: '' }))
        refresh()
      }
    })
  }

  const handleUpdateLesson = (id: string, moduleId: string) => {
    startTransition(async () => {
      await updateLesson(id, { title: editValue })
      setEditingLessonId(null)
      refresh()
    })
  }

  const handleDeleteLesson = (id: string) => {
    if (!window.confirm('Delete this lesson?')) return
    startTransition(async () => {
      await deleteLesson(id)
      refresh()
    })
  }

  const handleMoveLesson = (moduleId: string, lessons: LessonRow[], index: number, direction: 'up' | 'down') => {
    const next = [...lessons]
    const swap = direction === 'up' ? index - 1 : index + 1
    if (swap < 0 || swap >= next.length) return
    ;[next[index], next[swap]] = [next[swap], next[index]]
    setModules((mods) =>
      mods.map((m) => (m.id === moduleId ? { ...m, lessons: next } : m)),
    )
    startTransition(async () => {
      await reorderLessons(moduleId, next.map((l) => l.id))
    })
  }

  const handleTogglePreview = (id: string, current: boolean, moduleId: string) => {
    startTransition(async () => {
      await updateLesson(id, { is_preview: !current })
      refresh()
    })
  }

  // ── Publish ──────────────────────────────────────────────

  const handlePublish = async () => {
    setPublishError('')
    setIsPublishing(true)
    const result = await publishCourse(courseId)
    if (result?.error) {
      setPublishError(result.error.form?.[0] ?? 'Publish failed')
    } else {
      refresh()
    }
    setIsPublishing(false)
  }

  return (
    <div className="space-y-6">
      {/* Publish bar */}
      {courseStatus !== 'published' && (
        <div className="flex items-center justify-between rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-3">
          <div>
            <p className="text-sm font-medium text-amber-300">Ready to publish?</p>
            {publishError && <p className="text-xs text-red-400 mt-0.5">{publishError}</p>}
          </div>
          <Button variant="primary" size="sm" isLoading={isPublishing} onClick={handlePublish}>
            Publish course
          </Button>
        </div>
      )}
      {courseStatus === 'published' && (
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3">
          <p className="text-sm font-medium text-emerald-400">✓ This course is published and visible to students.</p>
        </div>
      )}

      {/* Add module */}
      <div className="flex gap-3">
        <div className="flex-1">
          <Input
            label="New module"
            name="new-module"
            value={newModuleTitle}
            onChange={(e) => setNewModuleTitle(e.target.value)}
            placeholder="e.g. Introduction"
            error={moduleError ? [moduleError] : undefined}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddModule())}
          />
        </div>
        <div className="flex items-end">
          <Button
            type="button"
            variant="secondary"
            size="md"
            isLoading={isPending}
            onClick={handleAddModule}
          >
            Add module
          </Button>
        </div>
      </div>

      {/* Module list */}
      {modules.length === 0 ? (
        <div className="rounded-2xl border border-stone-800 bg-stone-900 p-10 text-center">
          <p className="text-stone-500 text-sm">Add your first module above to get started.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {modules.map((mod, mIdx) => (
            <section
              key={mod.id}
              className="overflow-hidden rounded-2xl border border-stone-800 bg-stone-900"
            >
              {/* Module header */}
              <div className="flex items-center gap-3 border-b border-stone-800 bg-stone-950 px-4 py-3">
                <div className="flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => handleMoveModule(mIdx, 'up')}
                    disabled={mIdx === 0 || isPending}
                    className="text-stone-600 hover:text-stone-300 disabled:opacity-30 text-xs leading-none"
                    aria-label="Move module up"
                  >▲</button>
                  <button
                    type="button"
                    onClick={() => handleMoveModule(mIdx, 'down')}
                    disabled={mIdx === modules.length - 1 || isPending}
                    className="text-stone-600 hover:text-stone-300 disabled:opacity-30 text-xs leading-none"
                    aria-label="Move module down"
                  >▼</button>
                </div>

                {editingModuleId === mod.id ? (
                  <form
                    className="flex flex-1 items-center gap-2"
                    onSubmit={(e) => { e.preventDefault(); handleUpdateModule(mod.id) }}
                  >
                    <input
                      autoFocus
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      className="flex-1 rounded-lg border border-stone-700 bg-stone-800 px-3 py-1.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                    />
                    <Button type="submit" variant="primary" size="sm" isLoading={isPending}>Save</Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setEditingModuleId(null)}>Cancel</Button>
                  </form>
                ) : (
                  <>
                    <h3 className="flex-1 text-sm font-semibold text-white">
                      {mIdx + 1}. {mod.title}
                    </h3>
                    <span className="text-xs text-stone-500">{mod.lessons.length} lesson{mod.lessons.length !== 1 ? 's' : ''}</span>
                    <button
                      type="button"
                      onClick={() => { setEditingModuleId(mod.id); setEditValue(mod.title) }}
                      className="text-xs text-stone-500 hover:text-stone-300 transition-colors"
                    >Edit</button>
                    <button
                      type="button"
                      onClick={() => handleDeleteModule(mod.id)}
                      className="text-xs text-red-500 hover:text-red-400 transition-colors"
                    >Delete</button>
                  </>
                )}
              </div>

              {/* Lessons */}
              <div className="divide-y divide-stone-800">
                {mod.lessons.map((lesson, lIdx) => (
                  <div key={lesson.id} className="px-4 py-3">
                    <div className="flex items-start gap-3">
                      <div className="flex flex-col gap-0.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => handleMoveLesson(mod.id, mod.lessons, lIdx, 'up')}
                          disabled={lIdx === 0 || isPending}
                          className="text-stone-600 hover:text-stone-400 disabled:opacity-30 text-xs leading-none"
                          aria-label="Move lesson up"
                        >▲</button>
                        <button
                          type="button"
                          onClick={() => handleMoveLesson(mod.id, mod.lessons, lIdx, 'down')}
                          disabled={lIdx === mod.lessons.length - 1 || isPending}
                          className="text-stone-600 hover:text-stone-400 disabled:opacity-30 text-xs leading-none"
                          aria-label="Move lesson down"
                        >▼</button>
                      </div>

                      <div className="flex-1 space-y-2">
                        {editingLessonId === lesson.id ? (
                          <form
                            className="flex items-center gap-2"
                            onSubmit={(e) => { e.preventDefault(); handleUpdateLesson(lesson.id, mod.id) }}
                          >
                            <input
                              autoFocus
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              className="flex-1 rounded-lg border border-stone-700 bg-stone-800 px-3 py-1.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                            />
                            <Button type="submit" variant="primary" size="sm" isLoading={isPending}>Save</Button>
                            <Button type="button" variant="ghost" size="sm" onClick={() => setEditingLessonId(null)}>Cancel</Button>
                          </form>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-white">{lesson.title}</span>
                            {lesson.video_storage_path && (
                              <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-xs text-emerald-400">Video</span>
                            )}
                            {lesson.is_preview && (
                              <span className="rounded-full bg-amber-400/10 px-1.5 py-0.5 text-xs text-amber-400">Preview</span>
                            )}
                            <div className="ml-auto flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => handleTogglePreview(lesson.id, lesson.is_preview, mod.id)}
                                className="text-xs text-stone-500 hover:text-stone-300 transition-colors"
                              >
                                {lesson.is_preview ? 'Remove preview' : 'Mark preview'}
                              </button>
                              <button
                                type="button"
                                onClick={() => { setEditingLessonId(lesson.id); setEditValue(lesson.title) }}
                                className="text-xs text-stone-500 hover:text-stone-300 transition-colors"
                              >Edit</button>
                              <button
                                type="button"
                                onClick={() => handleDeleteLesson(lesson.id)}
                                className="text-xs text-red-500 hover:text-red-400 transition-colors"
                              >Delete</button>
                            </div>
                          </div>
                        )}

                        <VideoUploader
                          lessonId={lesson.id}
                          hasVideo={!!lesson.video_storage_path}
                          onUploadComplete={refresh}
                        />
                      </div>
                    </div>
                  </div>
                ))}

                {/* Add lesson */}
                <div className="flex gap-3 bg-stone-950/40 px-4 py-3">
                  <input
                    value={newLessonTitles[mod.id] ?? ''}
                    onChange={(e) =>
                      setNewLessonTitles((p) => ({ ...p, [mod.id]: e.target.value }))
                    }
                    onKeyDown={(e) =>
                      e.key === 'Enter' && (e.preventDefault(), handleAddLesson(mod.id))
                    }
                    placeholder="New lesson title…"
                    className="flex-1 rounded-lg border border-stone-700 bg-stone-800/60 px-3 py-2 text-sm text-stone-100 placeholder:text-stone-600 focus:border-amber-400 focus:outline-none"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    isLoading={isPending}
                    onClick={() => handleAddLesson(mod.id)}
                  >
                    + Add lesson
                  </Button>
                  {lessonErrors[mod.id] && (
                    <p className="text-xs text-red-400 self-center">{lessonErrors[mod.id]}</p>
                  )}
                </div>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
