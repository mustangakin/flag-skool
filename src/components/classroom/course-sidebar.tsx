'use client'

import { useOptimistic, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createModule, deleteModule, reorderModules, updateModule } from '@/actions/modules'
import {
  createLessonPage,
  deleteLesson,
  duplicateLesson,
  moveLesson,
  setLessonPublished,
} from '@/actions/lessons'
import { moveFolderTo, moveLessonTo } from '@/lib/course-outline'
import { DotsIcon, Menu, MenuItem } from './classroom-menu'
import { CourseOutline, type OutlineAction } from './course-outline'
import { EditorField, EditorModal } from './editor-modal'

export interface SidebarLesson {
  id: string
  title: string
  sort_order: number
  published: boolean
}

export interface SidebarModule {
  id: string
  title: string
  sort_order: number
  lessons: SidebarLesson[]
}

interface CourseSidebarProps {
  courseId: string
  courseTitle: string
  modules: SidebarModule[]
  currentLessonId: string
  completedLessonIds: string[]
  progressPct: number
  isAdmin: boolean
  canPreviewAsMember: boolean
  viewAsMember: boolean
  onToggleViewAsMember: () => void
  onSelectLesson: (lessonId: string) => void
  onLessonCreated: (newLessonId: string) => void
  onLessonRemoved: (lessonId: string) => void
  onEditLesson: (lessonId: string) => void
}

type Optimistic =
  | { type: 'move-lesson'; lessonId: string; moduleId: string; index: number }
  | { type: 'move-folder'; folderId: string; index: number }
  | { type: 'publish'; lessonId: string; published: boolean }
  | { type: 'remove-lesson'; lessonId: string }
  | { type: 'remove-folder'; folderId: string }
  | { type: 'rename-folder'; folderId: string; title: string }

function applyOptimistic(modules: SidebarModule[], change: Optimistic): SidebarModule[] {
  switch (change.type) {
    case 'move-lesson':
      return moveLessonTo(modules, change.lessonId, change.moduleId, change.index)
    case 'move-folder':
      return moveFolderTo(modules, change.folderId, change.index)
    case 'publish':
      return modules.map((m) => ({
        ...m,
        lessons: m.lessons.map((l) => (l.id === change.lessonId ? { ...l, published: change.published } : l)),
      }))
    case 'remove-lesson':
      return modules.map((m) => ({ ...m, lessons: m.lessons.filter((l) => l.id !== change.lessonId) }))
    case 'remove-folder':
      return modules.filter((m) => m.id !== change.folderId)
    case 'rename-folder':
      return modules.map((m) => (m.id === change.folderId ? { ...m, title: change.title } : m))
  }
}

type Dialog =
  | { kind: 'new-folder' }
  | { kind: 'rename-folder'; folder: SidebarModule }
  | { kind: 'delete-folder'; folder: SidebarModule }
  | { kind: 'delete-lesson'; lesson: SidebarLesson }
  | null

type MutationResult = { success: boolean; error?: string } | null

export function CourseSidebar({
  courseId,
  courseTitle,
  modules,
  currentLessonId,
  completedLessonIds,
  progressPct,
  isAdmin,
  canPreviewAsMember,
  viewAsMember,
  onToggleViewAsMember,
  onSelectLesson,
  onLessonCreated,
  onLessonRemoved,
  onEditLesson,
}: CourseSidebarProps) {
  const router = useRouter()
  const [outline, applyChange] = useOptimistic(modules, applyOptimistic)
  const [, startTransition] = useTransition()
  const [menuOpen, setMenuOpen] = useState(false)
  const [outlineOpen, setOutlineOpen] = useState(false)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [folderTitle, setFolderTitle] = useState('')
  const [dialogError, setDialogError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const completed = new Set(completedLessonIds)

  /** Apply a change instantly, persist it, then pull the server's truth. */
  function mutate(change: Optimistic | null, run: () => Promise<MutationResult>) {
    setError(null)
    startTransition(async () => {
      if (change) applyChange(change)
      const res = await run().catch(() => ({ success: false, error: 'Something went wrong.' }))
      if (res && !res.success) setError(res.error ?? 'Something went wrong.')
      router.refresh()
    })
  }

  async function addPage(moduleId?: string) {
    setMenuOpen(false)
    setBusy(true)
    setError(null)
    const res = await createLessonPage(courseId, moduleId).catch(() => ({
      success: false as const,
      error: 'Could not add the page.',
    }))
    setBusy(false)
    if (!res.success) return setError(res.error)
    onLessonCreated(res.lessonId)
  }

  function openFolderDialog(next: Dialog, title = '') {
    setFolderTitle(title)
    setDialogError(null)
    setDialog(next)
    setMenuOpen(false)
  }

  async function confirmFolder() {
    const title = folderTitle.trim()
    if (!dialog || title.length < 2) return setDialogError('Folder names need at least 2 characters.')

    if (dialog.kind === 'new-folder') {
      setBusy(true)
      const res = await createModule(courseId, title)
      setBusy(false)
      if (res?.error) return setDialogError(Object.values(res.error).flat()[0] ?? 'Could not add the folder.')
      setDialog(null)
      router.refresh()
      return
    }

    if (dialog.kind === 'rename-folder') {
      const folderId = dialog.folder.id
      setDialog(null)
      mutate({ type: 'rename-folder', folderId, title }, async () => {
        const res = await updateModule(folderId, title)
        return res?.error ? { success: false, error: 'Could not rename the folder.' } : null
      })
    }
  }

  function confirmDelete() {
    if (dialog?.kind === 'delete-lesson') {
      const { lesson } = dialog
      setDialog(null)
      mutate({ type: 'remove-lesson', lessonId: lesson.id }, async () => {
        const res = await deleteLesson(lesson.id)
        if (res?.error) return { success: false, error: 'Could not delete the page.' }
        onLessonRemoved(lesson.id)
        return null
      })
    } else if (dialog?.kind === 'delete-folder') {
      const { folder } = dialog
      setDialog(null)
      mutate({ type: 'remove-folder', folderId: folder.id }, async () => {
        const res = await deleteModule(folder.id)
        if (res?.error) return { success: false, error: 'Could not delete the folder.' }
        const removed = folder.lessons.find((l) => l.id === currentLessonId)
        if (removed) onLessonRemoved(removed.id)
        return null
      })
    }
  }

  function handleOutline(action: OutlineAction) {
    switch (action.type) {
      case 'select':
        setOutlineOpen(false)
        return onSelectLesson(action.lessonId)
      case 'edit':
        setOutlineOpen(false)
        return onEditLesson(action.lessonId)
      case 'duplicate':
        return mutate(null, () => duplicateLesson(action.lessonId))
      case 'publish':
        return mutate(action, () => setLessonPublished(action.lessonId, action.published))
      case 'delete-lesson':
        return setDialog({ kind: 'delete-lesson', lesson: action.lesson })
      case 'move-lesson':
        return mutate(action, () => moveLesson(action.lessonId, action.moduleId, action.index))
      case 'add-page':
        return void addPage(action.moduleId)
      case 'rename-folder':
        return openFolderDialog({ kind: 'rename-folder', folder: action.folder }, action.folder.title)
      case 'delete-folder':
        return setDialog({ kind: 'delete-folder', folder: action.folder })
      case 'move-folder': {
        const ordered = moveFolderTo(outline, action.folderId, action.index).map((m) => m.id)
        return mutate(action, async () => {
          await reorderModules(courseId, ordered)
          return null
        })
      }
    }
  }

  const lessonCount = outline.reduce((n, m) => n + m.lessons.length, 0)

  return (
    <aside className="w-full shrink-0 lg:sticky lg:top-4 lg:w-72">
      <div className="relative flex items-center justify-between gap-2 px-1">
        <h2 className="truncate text-base font-bold text-fg">{courseTitle}</h2>

        {canPreviewAsMember && (
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Course options"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              disabled={busy}
              className="grid size-8 place-items-center rounded-lg text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-50"
            >
              <DotsIcon />
            </button>
            {menuOpen && (
              <Menu onClose={() => setMenuOpen(false)} className="right-0 top-full mt-1">
                {isAdmin && <MenuItem onClick={() => void addPage()}>Add page</MenuItem>}
                {isAdmin && <MenuItem onClick={() => openFolderDialog({ kind: 'new-folder' })}>Add folder</MenuItem>}
                <MenuItem
                  onClick={() => {
                    setMenuOpen(false)
                    onToggleViewAsMember()
                  }}
                >
                  {viewAsMember ? 'Exit member view' : 'View as member'}
                </MenuItem>
              </Menu>
            )}
          </div>
        )}
      </div>

      <ProgressPill percent={progressPct} />

      <button
        type="button"
        onClick={() => setOutlineOpen((open) => !open)}
        aria-expanded={outlineOpen}
        className="mt-3 flex w-full items-center justify-between rounded-lg border border-border px-3 py-2 text-sm font-semibold text-fg lg:hidden"
      >
        Course outline · {lessonCount} {lessonCount === 1 ? 'page' : 'pages'}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          className={`size-4 transition-transform ${outlineOpen ? 'rotate-180' : ''}`}
          aria-hidden
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {error && <p className="mt-3 px-1 text-xs font-medium text-danger">{error}</p>}

      <div className={`mt-3 ${outlineOpen ? 'block' : 'hidden'} lg:block`}>
        {outline.length > 0 ? (
          <CourseOutline
            modules={outline}
            currentLessonId={currentLessonId}
            completedLessonIds={completed}
            isAdmin={isAdmin}
            onAction={handleOutline}
          />
        ) : (
          <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-fg-subtle">
            No pages yet.
          </p>
        )}
      </div>

      {(dialog?.kind === 'new-folder' || dialog?.kind === 'rename-folder') && (
        <EditorModal
          title={dialog.kind === 'new-folder' ? 'Add folder' : 'Rename folder'}
          confirmLabel={dialog.kind === 'new-folder' ? 'Add' : 'Save'}
          confirmDisabled={busy || !folderTitle.trim()}
          error={dialogError}
          onConfirm={() => void confirmFolder()}
          onCancel={() => setDialog(null)}
        >
          <EditorField label="Folder name" value={folderTitle} onChange={setFolderTitle} maxLength={100} autoFocus />
        </EditorModal>
      )}

      {(dialog?.kind === 'delete-lesson' || dialog?.kind === 'delete-folder') && (
        <EditorModal
          title={dialog.kind === 'delete-lesson' ? 'Delete page?' : 'Delete folder?'}
          confirmLabel="Delete"
          onConfirm={confirmDelete}
          onCancel={() => setDialog(null)}
        >
          <p className="text-sm text-fg-muted">{deleteMessage(dialog)}</p>
        </EditorModal>
      )}
    </aside>
  )
}

function deleteMessage(dialog: Extract<Dialog, { kind: 'delete-lesson' | 'delete-folder' }>): string {
  if (dialog.kind === 'delete-lesson') {
    return `“${dialog.lesson.title}” and members' progress on it will be deleted. This can't be undone.`
  }
  const count = dialog.folder.lessons.length
  if (count === 0) return `“${dialog.folder.title}” will be deleted.`
  return `“${dialog.folder.title}” and its ${count} ${count === 1 ? 'page' : 'pages'} will be deleted. This can't be undone.`
}

/** Skool's progress bar: the percentage sits inside the filled part. */
function ProgressPill({ percent }: { percent: number }) {
  return (
    <div
      role="progressbar"
      aria-label="Course progress"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className="mt-2 h-5 w-full overflow-hidden rounded-pill bg-surface-2"
    >
      <div
        className="flex h-full items-center rounded-pill bg-accent px-2 text-[11px] font-bold text-accent-fg transition-[width] duration-300"
        style={{ width: `max(2.75rem, ${percent}%)` }}
      >
        {percent}%
      </div>
    </div>
  )
}
