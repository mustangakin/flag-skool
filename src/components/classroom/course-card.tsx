'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import type { ClassroomCourseCard } from '@/lib/classroom'

interface CourseCardProps {
  course: ClassroomCourseCard
  communitySlug: string
  isAdmin?: boolean
  draggable?: boolean
  isDragging?: boolean
  onDragStart?: (e: React.DragEvent) => void
  onDragOver?: (e: React.DragEvent) => void
  onDrop?: (e: React.DragEvent) => void
  onDragEnd?: (e: React.DragEvent) => void
  onEdit?: () => void
  onMoveLeft?: () => void
  onMoveRight?: () => void
  onDuplicate?: () => void
  onDelete?: () => void
}

export function CourseCard({
  course,
  communitySlug,
  isAdmin = false,
  draggable = false,
  isDragging = false,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onEdit,
  onMoveLeft,
  onMoveRight,
  onDuplicate,
  onDelete,
}: CourseCardProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const courseHref = course.locked ? null : `/${communitySlug}/classroom/${course.slug}`

  function handleShare(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    const url = `${window.location.origin}/${communitySlug}/classroom/${course.slug}`
    void navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => {
      setCopied(false)
      setMenuOpen(false)
    }, 1500)
  }

  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={`group relative flex h-full flex-col rounded-card border border-border bg-surface shadow-card transition-all duration-150 hover:shadow-pop ${
        isDragging ? 'opacity-40 scale-[0.98] ring-2 ring-accent' : ''
      } ${draggable ? 'cursor-grab active:cursor-grabbing' : ''}`}
    >
      {/* Thumbnail Banner */}
      <CardLink
        href={courseHref}
        className="relative aspect-video w-full overflow-hidden rounded-t-card bg-surface-2 block"
      >
        {course.thumbnailUrl ? (
          <Image
            src={course.thumbnailUrl}
            alt={course.title}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-102"
            sizes="(min-width:1024px) 30vw, (min-width:640px) 45vw, 90vw"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-accent/25 to-surface-2">
            <span className="text-3xl">🎓</span>
          </div>
        )}

        {course.locked && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/65 text-center backdrop-blur-[1px]">
            <span className="text-2xl">🔒</span>
            <span className="text-sm font-semibold text-white">
              {course.lockReason ?? `Unlock at Level ${course.unlockLevel}`}
            </span>
          </div>
        )}

        {course.status === 'draft' && (
          <span className="absolute left-2 top-2 rounded-pill bg-fg px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide text-bg">
            Draft
          </span>
        )}
      </CardLink>

      {/* Admin 3-dot Dropdown (Top Right) */}
      {isAdmin && (
        <div className="absolute right-2 top-2 z-30">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              setMenuOpen((prev) => !prev)
            }}
            aria-label="Course actions"
            className="grid size-8 place-items-center rounded-full bg-black/60 text-white backdrop-blur-xs transition-colors hover:bg-black/80"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="size-4">
              <circle cx="5" cy="12" r="2" />
              <circle cx="12" cy="12" r="2" />
              <circle cx="19" cy="12" r="2" />
            </svg>
          </button>

          {menuOpen && (
            <>
              {/* Invisible backdrop to dismiss menu on click outside */}
              <div
                className="fixed inset-0 z-40"
                onClick={(e) => {
                  e.stopPropagation()
                  setMenuOpen(false)
                }}
              />
              <div
                className="absolute right-0 top-full mt-1.5 w-48 rounded-xl border border-border bg-surface p-1 shadow-2xl text-xs z-50 divide-y divide-border/30"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="py-0.5">
                  {onEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false)
                        onEdit()
                      }}
                      className="w-full rounded px-3 py-2 text-left font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
                    >
                      Edit course
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!onMoveLeft}
                    onClick={() => {
                      setMenuOpen(false)
                      onMoveLeft?.()
                    }}
                    className="w-full rounded px-3 py-2 text-left font-medium text-fg-muted hover:bg-surface-2 hover:text-fg disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent"
                  >
                    Move ←
                  </button>

                  <button
                    type="button"
                    disabled={!onMoveRight}
                    onClick={() => {
                      setMenuOpen(false)
                      onMoveRight?.()
                    }}
                    className="w-full rounded px-3 py-2 text-left font-medium text-fg-muted hover:bg-surface-2 hover:text-fg disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent"
                  >
                    Move →
                  </button>

                  {onDuplicate && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false)
                        onDuplicate()
                      }}
                      className="w-full rounded px-3 py-2 text-left font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
                    >
                      Duplicate course
                    </button>
                  )}
                </div>

                <div className="py-0.5">
                  <Link
                    href={`/${communitySlug}/classroom/${course.slug}?view=member`}
                    onClick={() => setMenuOpen(false)}
                    className="block w-full rounded px-3 py-2 text-left font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
                  >
                    View as member
                  </Link>

                  <button
                    type="button"
                    onClick={handleShare}
                    className="w-full rounded px-3 py-2 text-left font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
                  >
                    {copied ? 'Link copied' : 'Copy course link'}
                  </button>
                </div>

                <div className="py-0.5">
                  {onDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false)
                        onDelete()
                      }}
                      className="w-full rounded px-3 py-2 text-left font-medium text-danger hover:bg-danger/10"
                    >
                      Delete course
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Card Body */}
      <CardLink href={courseHref} className="flex flex-1 flex-col p-4">
        <h3 className="font-bold leading-snug text-fg group-hover:text-accent transition-colors">
          {course.title}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-fg-muted">
          {course.description}
        </p>

        {!course.locked && (
          <div className="mt-auto flex items-center gap-2 pt-4">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{ width: `${course.progressPct}%` }}
              />
            </div>
            <span className="shrink-0 text-xs font-semibold text-fg-muted">
              {course.progressPct}%
            </span>
          </div>
        )}
      </CardLink>
    </div>
  )
}

/** A locked course has nowhere to go, so its card renders as plain content, not a link. */
function CardLink({
  href,
  className,
  children,
}: {
  href: string | null
  className: string
  children: React.ReactNode
}) {
  if (!href) return <div className={className}>{children}</div>
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  )
}
