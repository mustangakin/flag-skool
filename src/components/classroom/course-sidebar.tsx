'use client'

import { useState } from 'react'
import { createModule } from '@/actions/modules'
import { createLessonPage } from '@/actions/lessons'

export interface SidebarLesson {
  id: string
  title: string
  sort_order: number
  is_preview?: boolean
}

export interface SidebarModule {
  id: string
  title: string
  sort_order: number
  lessons: SidebarLesson[]
}

interface CourseSidebarProps {
  courseId: string
  courseSlug: string
  courseTitle: string
  communitySlug: string
  modules: SidebarModule[]
  currentLessonId: string
  completedLessonIds: string[]
  progressPct: number
  isAdmin: boolean
  viewAsMember: boolean
  onToggleViewAsMember: () => void
  onSelectLesson: (lessonId: string) => void
  onLessonCreated: (newLessonId: string) => void
}

export function CourseSidebar({
  courseId,
  courseTitle,
  modules,
  currentLessonId,
  completedLessonIds,
  progressPct,
  isAdmin,
  viewAsMember,
  onToggleViewAsMember,
  onSelectLesson,
  onLessonCreated,
}: CourseSidebarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [showFolderModal, setShowFolderModal] = useState(false)
  const [folderTitle, setFolderTitle] = useState('')
  const [creating, setCreating] = useState(false)

  const completedSet = new Set(completedLessonIds)

  async function handleAddPage(moduleId?: string) {
    setMenuOpen(false)
    setCreating(true)
    const res = await createLessonPage(courseId, moduleId)
    setCreating(false)
    if (res.success) {
      onLessonCreated(res.lessonId)
    }
  }

  async function handleCreateFolder() {
    if (!folderTitle.trim()) return
    setCreating(true)
    await createModule(courseId, folderTitle.trim())
    setCreating(false)
    setShowFolderModal(false)
    setFolderTitle('')
    setMenuOpen(false)
  }

  return (
    <aside className="w-full lg:w-72 shrink-0 space-y-4">
      {/* Course Title and Admin ... Menu */}
      <div className="relative flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-fg truncate">{courseTitle}</h2>

        {isAdmin && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Course options"
              className="grid size-7 place-items-center rounded-lg text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="size-4">
                <circle cx="5" cy="12" r="2" />
                <circle cx="12" cy="12" r="2" />
                <circle cx="19" cy="12" r="2" />
              </svg>
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-full z-30 mt-1 w-44 rounded-lg border border-border bg-surface p-1 shadow-pop text-xs">
                <button
                  type="button"
                  onClick={() => handleAddPage()}
                  disabled={creating}
                  className="w-full rounded px-3 py-2 text-left font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
                >
                  Add page
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowFolderModal(true)
                    setMenuOpen(false)
                  }}
                  className="w-full rounded px-3 py-2 text-left font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
                >
                  Add folder
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleViewAsMember()
                    setMenuOpen(false)
                  }}
                  className="w-full rounded px-3 py-2 text-left font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
                >
                  {viewAsMember ? 'Exit preview' : 'View as member'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Progress Bar (Matching Screenshot 2: e.g. "0%") */}
      <div className="space-y-1.5">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
          <div
            className="h-full rounded-full bg-accent transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="text-[11px] font-semibold text-fg-subtle">{progressPct}%</div>
      </div>

      {/* Module and Lesson Tree */}
      <nav className="space-y-3">
        {modules.map((mod) => (
          <div key={mod.id} className="space-y-1">
            {modules.length > 1 && (
              <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-fg-subtle">
                {mod.title}
              </div>
            )}

            <div className="space-y-1">
              {mod.lessons.map((lesson) => {
                const isActive = lesson.id === currentLessonId
                const isCompleted = completedSet.has(lesson.id)

                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => onSelectLesson(lesson.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                      isActive
                        ? 'bg-[#FDE047] font-semibold text-neutral-950 shadow-xs'
                        : 'text-fg-muted hover:bg-surface-2 hover:text-fg'
                    }`}
                  >
                    <span className="truncate">{lesson.title}</span>
                    {isCompleted && (
                      <span className={`shrink-0 text-xs ${isActive ? 'text-neutral-950' : 'text-success'}`}>
                        ✓
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        ))}

        {modules.length === 0 && (
          <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-fg-subtle">
            No pages yet.
          </div>
        )}
      </nav>

      {/* Add Folder Modal */}
      {showFolderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-card border border-border bg-surface p-5 shadow-pop">
            <h3 className="text-base font-bold text-fg">Add folder</h3>
            <div className="mt-3">
              <input
                type="text"
                value={folderTitle}
                onChange={(e) => setFolderTitle(e.target.value)}
                placeholder="Folder title"
                className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-fg outline-none focus:border-link"
              />
            </div>
            <div className="mt-4 flex justify-end gap-2 text-xs font-bold uppercase tracking-wider">
              <button
                type="button"
                onClick={() => setShowFolderModal(false)}
                className="px-3 py-1.5 text-fg-muted hover:text-fg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateFolder}
                disabled={creating}
                className="rounded-lg bg-accent px-4 py-1.5 text-accent-fg hover:opacity-90 disabled:opacity-50"
              >
                {creating ? 'Adding...' : 'Add'}
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  )
}
