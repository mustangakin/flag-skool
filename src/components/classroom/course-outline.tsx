'use client'

import { useState } from 'react'
import { siblingIndex } from '@/lib/course-outline'
import { DEFAULT_MODULE_TITLE } from '@/lib/validations/course'
import { DotsIcon, Menu, MenuItem } from './classroom-menu'
import type { SidebarLesson, SidebarModule } from './course-sidebar'

export type OutlineAction =
  | { type: 'select'; lessonId: string }
  | { type: 'edit'; lessonId: string }
  | { type: 'duplicate'; lessonId: string }
  | { type: 'publish'; lessonId: string; published: boolean }
  | { type: 'delete-lesson'; lesson: SidebarLesson }
  | { type: 'move-lesson'; lessonId: string; moduleId: string; index: number }
  | { type: 'add-page'; moduleId: string }
  | { type: 'rename-folder'; folder: SidebarModule }
  | { type: 'delete-folder'; folder: SidebarModule }
  | { type: 'move-folder'; folderId: string; index: number }

interface CourseOutlineProps {
  modules: SidebarModule[]
  currentLessonId: string
  completedLessonIds: Set<string>
  isAdmin: boolean
  onAction: (action: OutlineAction) => void
}

type Drag = { kind: 'lesson' | 'folder'; id: string } | null
type DropTarget = { moduleId: string; beforeLessonId: string | null } | { folderId: string } | null

/** Skool's course outline: folders that collapse, pages with admin menus, drag to reorder. */
export function CourseOutline({ modules, currentLessonId, completedLessonIds, isAdmin, onAction }: CourseOutlineProps) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [menuFor, setMenuFor] = useState<string | null>(null)
  const [drag, setDrag] = useState<Drag>(null)
  const [dropTarget, setDropTarget] = useState<DropTarget>(null)

  // A lone auto-created folder is an implementation detail, not a folder the admin made.
  const showFolders = modules.length > 1 || (modules[0] !== undefined && modules[0].title !== DEFAULT_MODULE_TITLE)

  function toggleFolder(id: string) {
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function endDrag() {
    setDrag(null)
    setDropTarget(null)
  }

  function dropOnLesson(mod: SidebarModule, beforeLessonId: string | null) {
    if (drag?.kind !== 'lesson') return
    onAction({
      type: 'move-lesson',
      lessonId: drag.id,
      moduleId: mod.id,
      index: siblingIndex(mod.lessons, drag.id, beforeLessonId),
    })
    endDrag()
  }

  function dropOnFolder(mod: SidebarModule) {
    if (drag?.kind === 'lesson') return dropOnLesson(mod, null)
    if (drag?.kind === 'folder' && drag.id !== mod.id) {
      const rest = modules.filter((m) => m.id !== drag.id)
      onAction({ type: 'move-folder', folderId: drag.id, index: rest.findIndex((m) => m.id === mod.id) })
    }
    endDrag()
  }

  return (
    <nav aria-label="Course outline" className="space-y-1">
      {modules.map((mod, folderIndex) => {
        const hasActive = mod.lessons.some((l) => l.id === currentLessonId)
        const isOpen = !showFolders || !collapsed.has(mod.id) || hasActive
        const folderDrop = dropTarget !== null && 'folderId' in dropTarget && dropTarget.folderId === mod.id

        return (
          <section key={mod.id} aria-label={showFolders ? mod.title : undefined}>
            {showFolders && (
              <div
                draggable={isAdmin}
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', mod.id)
                  setDrag({ kind: 'folder', id: mod.id })
                }}
                onDragEnd={endDrag}
                onDragOver={(e) => {
                  if (!drag) return
                  e.preventDefault()
                  setDropTarget({ folderId: mod.id })
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  dropOnFolder(mod)
                }}
                className={`group relative flex items-center rounded-lg transition-colors ${
                  folderDrop ? 'bg-surface-2 ring-1 ring-accent' : ''
                } ${drag?.kind === 'folder' && drag.id === mod.id ? 'opacity-40' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => toggleFolder(mod.id)}
                  aria-expanded={isOpen}
                  className="flex min-w-0 flex-1 items-center gap-2 px-2 py-2 text-left text-sm font-semibold text-fg"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    className={`size-3.5 shrink-0 text-fg-subtle transition-transform ${isOpen ? 'rotate-90' : ''}`}
                    aria-hidden
                  >
                    <path d="m9 6 6 6-6 6" />
                  </svg>
                  <span className="truncate">{mod.title}</span>
                </button>

                {isAdmin && (
                  <RowMenu
                    label={`Folder options for ${mod.title}`}
                    open={menuFor === `folder:${mod.id}`}
                    onOpenChange={(open) => setMenuFor(open ? `folder:${mod.id}` : null)}
                  >
                    <MenuItem onClick={() => { setMenuFor(null); onAction({ type: 'add-page', moduleId: mod.id }) }}>
                      Add page
                    </MenuItem>
                    <MenuItem onClick={() => { setMenuFor(null); onAction({ type: 'rename-folder', folder: mod }) }}>
                      Rename folder
                    </MenuItem>
                    {folderIndex > 0 && (
                      <MenuItem
                        onClick={() => { setMenuFor(null); onAction({ type: 'move-folder', folderId: mod.id, index: folderIndex - 1 }) }}
                      >
                        Move up
                      </MenuItem>
                    )}
                    {folderIndex < modules.length - 1 && (
                      <MenuItem
                        onClick={() => { setMenuFor(null); onAction({ type: 'move-folder', folderId: mod.id, index: folderIndex + 1 }) }}
                      >
                        Move down
                      </MenuItem>
                    )}
                    <MenuItem danger onClick={() => { setMenuFor(null); onAction({ type: 'delete-folder', folder: mod }) }}>
                      Delete folder
                    </MenuItem>
                  </RowMenu>
                )}
              </div>
            )}

            {isOpen && (
              <ul className={showFolders ? 'space-y-0.5 pl-3' : 'space-y-0.5'}>
                {mod.lessons.map((lesson, lessonIndex) => {
                  const isActive = lesson.id === currentLessonId
                  const isDone = completedLessonIds.has(lesson.id)
                  const isDropBefore =
                    dropTarget !== null &&
                    'beforeLessonId' in dropTarget &&
                    dropTarget.beforeLessonId === lesson.id &&
                    drag?.id !== lesson.id
                  const otherFolders = modules.filter((m) => m.id !== mod.id)

                  return (
                    <li
                      key={lesson.id}
                      draggable={isAdmin}
                      onDragStart={(e) => {
                        e.stopPropagation()
                        e.dataTransfer.effectAllowed = 'move'
                        e.dataTransfer.setData('text/plain', lesson.id)
                        setDrag({ kind: 'lesson', id: lesson.id })
                      }}
                      onDragEnd={endDrag}
                      onDragOver={(e) => {
                        if (drag?.kind !== 'lesson') return
                        e.preventDefault()
                        e.stopPropagation()
                        setDropTarget({ moduleId: mod.id, beforeLessonId: lesson.id })
                      }}
                      onDrop={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        dropOnLesson(mod, lesson.id)
                      }}
                      className={`group relative flex items-center rounded-lg transition-colors ${
                        isActive ? 'bg-accent text-accent-fg' : 'text-fg-muted hover:bg-surface-2 hover:text-fg'
                      } ${drag?.id === lesson.id ? 'opacity-40' : ''}`}
                    >
                      {isDropBefore && (
                        <span className="pointer-events-none absolute inset-x-1 -top-px h-0.5 rounded-full bg-accent" aria-hidden />
                      )}
                      <button
                        type="button"
                        onClick={() => onAction({ type: 'select', lessonId: lesson.id })}
                        aria-current={isActive ? 'page' : undefined}
                        className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left text-sm"
                      >
                        <span className={`truncate ${isActive ? 'font-semibold' : ''} ${lesson.published ? '' : 'italic opacity-70'}`}>
                          {lesson.title}
                        </span>
                        {!lesson.published && (
                          <span
                            className={`shrink-0 rounded px-1 text-[10px] font-bold uppercase tracking-wide ${
                              isActive ? 'bg-accent-fg/20' : 'bg-surface-3 text-fg-subtle'
                            }`}
                          >
                            Draft
                          </span>
                        )}
                        {isDone && (
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3"
                            className={`ml-auto size-3.5 shrink-0 ${isActive ? '' : 'text-success'}`}
                            aria-label="Completed"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        )}
                      </button>

                      {isAdmin && (
                        <RowMenu
                          label={`Page options for ${lesson.title}`}
                          open={menuFor === `lesson:${lesson.id}`}
                          onOpenChange={(open) => setMenuFor(open ? `lesson:${lesson.id}` : null)}
                          onActiveRow={isActive}
                        >
                          <MenuItem onClick={() => { setMenuFor(null); onAction({ type: 'edit', lessonId: lesson.id }) }}>
                            Edit page
                          </MenuItem>
                          <MenuItem onClick={() => { setMenuFor(null); onAction({ type: 'duplicate', lessonId: lesson.id }) }}>
                            Duplicate
                          </MenuItem>
                          <MenuItem
                            onClick={() => {
                              setMenuFor(null)
                              onAction({ type: 'publish', lessonId: lesson.id, published: !lesson.published })
                            }}
                          >
                            {lesson.published ? 'Unpublish' : 'Publish'}
                          </MenuItem>
                          {lessonIndex > 0 && (
                            <MenuItem
                              onClick={() => {
                                setMenuFor(null)
                                onAction({ type: 'move-lesson', lessonId: lesson.id, moduleId: mod.id, index: lessonIndex - 1 })
                              }}
                            >
                              Move up
                            </MenuItem>
                          )}
                          {lessonIndex < mod.lessons.length - 1 && (
                            <MenuItem
                              onClick={() => {
                                setMenuFor(null)
                                onAction({ type: 'move-lesson', lessonId: lesson.id, moduleId: mod.id, index: lessonIndex + 1 })
                              }}
                            >
                              Move down
                            </MenuItem>
                          )}
                          {otherFolders.map((target) => (
                            <MenuItem
                              key={target.id}
                              onClick={() => {
                                setMenuFor(null)
                                onAction({ type: 'move-lesson', lessonId: lesson.id, moduleId: target.id, index: target.lessons.length })
                              }}
                            >
                              <span className="block truncate">Move to {target.title}</span>
                            </MenuItem>
                          ))}
                          <MenuItem danger onClick={() => { setMenuFor(null); onAction({ type: 'delete-lesson', lesson }) }}>
                            Delete page
                          </MenuItem>
                        </RowMenu>
                      )}
                    </li>
                  )
                })}

                {mod.lessons.length === 0 && showFolders && (
                  <li
                    onDragOver={(e) => {
                      if (drag?.kind !== 'lesson') return
                      e.preventDefault()
                      setDropTarget({ folderId: mod.id })
                    }}
                    onDrop={(e) => {
                      e.preventDefault()
                      dropOnLesson(mod, null)
                    }}
                    className="px-3 py-2 text-xs italic text-fg-subtle"
                  >
                    {isAdmin ? 'Empty folder — drag pages here' : 'No pages yet'}
                  </li>
                )}
              </ul>
            )}
          </section>
        )
      })}
    </nav>
  )
}

function RowMenu({
  label,
  open,
  onOpenChange,
  onActiveRow = false,
  children,
}: {
  label: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onActiveRow?: boolean
  children: React.ReactNode
}) {
  return (
    <div className="relative shrink-0 pr-1">
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`grid size-7 place-items-center rounded-md transition-opacity focus-visible:opacity-100 group-hover:opacity-100 ${
          open ? 'opacity-100' : 'opacity-0 max-lg:opacity-100'
        } ${onActiveRow ? 'hover:bg-accent-fg/15' : 'hover:bg-surface-3'}`}
      >
        <DotsIcon />
      </button>
      {open && (
        <Menu onClose={() => onOpenChange(false)} className="right-0 top-full mt-1">
          {children}
        </Menu>
      )}
    </div>
  )
}
