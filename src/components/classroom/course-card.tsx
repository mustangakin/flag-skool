'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft, ArrowRight, Copy, Ellipsis, Eye, Link2, Lock, Pencil, Trash2 } from 'lucide-react'
import { PlaceholderCover } from '@/components/ui/placeholder-cover'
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
      className={`group relative flex h-full flex-col rounded-card border border-border bg-surface transition-[border-color,opacity] duration-120 hover:border-border-strong ${
        isDragging ? 'opacity-40 ring-2 ring-accent' : ''
      } ${draggable ? 'cursor-grab active:cursor-grabbing' : ''}`}
    >
      {/* Thumbnail Banner */}
      <CardLink
        href={courseHref}
        className="relative block aspect-video w-full overflow-hidden rounded-t-[calc(var(--radius-card)-1px)] border-b border-border bg-surface-2"
      >
        {course.thumbnailUrl ? (
          <Image
            src={course.thumbnailUrl}
            alt=""
            fill
            className="object-cover"
            sizes="(min-width:1024px) 30vw, (min-width:640px) 45vw, 90vw"
          />
        ) : (
          <PlaceholderCover title={course.title} />
        )}

        {course.locked && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 px-4 text-center">
            <Lock size={20} aria-hidden className="text-white" />
            <span className="text-sm font-semibold text-white">
              {course.lockReason ?? `Unlocks at level ${course.unlockLevel}`}
            </span>
          </div>
        )}

        {course.status === 'draft' && (
          <span className="absolute left-2 top-2 inline-flex h-6 items-center rounded-md bg-surface px-2 text-caption font-semibold text-fg">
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
            className="grid size-9 place-items-center rounded-full bg-surface/90 text-fg shadow-pop transition-colors hover:bg-surface"
          >
            <Ellipsis size={18} aria-hidden />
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
                className="absolute right-0 top-full z-50 mt-1.5 w-52 divide-y divide-border rounded-card border border-border bg-surface p-1 text-sm shadow-pop"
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
                      className="flex min-h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-fg hover:bg-surface-2"
                    >
                      <Pencil size={16} aria-hidden className="text-fg-subtle" />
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
                    className="flex min-h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-fg hover:bg-surface-2 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent"
                  >
                    <ArrowLeft size={16} aria-hidden className="text-fg-subtle" />
                    Move left
                  </button>

                  <button
                    type="button"
                    disabled={!onMoveRight}
                    onClick={() => {
                      setMenuOpen(false)
                      onMoveRight?.()
                    }}
                    className="flex min-h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-fg hover:bg-surface-2 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent"
                  >
                    <ArrowRight size={16} aria-hidden className="text-fg-subtle" />
                    Move right
                  </button>

                  {onDuplicate && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false)
                        onDuplicate()
                      }}
                      className="flex min-h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-fg hover:bg-surface-2"
                    >
                      <Copy size={16} aria-hidden className="text-fg-subtle" />
                      Duplicate course
                    </button>
                  )}
                </div>

                <div className="py-0.5">
                  <Link
                    href={`/${communitySlug}/classroom/${course.slug}?view=member`}
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-fg hover:bg-surface-2"
                  >
                    <Eye size={16} aria-hidden className="text-fg-subtle" />
                    View as member
                  </Link>

                  <button
                    type="button"
                    onClick={handleShare}
                    className="flex min-h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-fg hover:bg-surface-2"
                  >
                    <Link2 size={16} aria-hidden className="text-fg-subtle" />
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
                      className="flex min-h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-danger hover:bg-danger/10"
                    >
                      <Trash2 size={16} aria-hidden />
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
        <h3 className="text-title-sm font-semibold text-fg">{course.title}</h3>
        {course.description && (
          <p className="mt-1.5 line-clamp-2 text-sm text-fg-muted">{course.description}</p>
        )}

        <div className="mt-auto pt-4">
          <p className="text-caption text-fg-subtle tabular-nums">
            {course.completedLessons > 0
              ? `${course.completedLessons} of ${course.totalLessons} lessons done`
              : `${course.totalLessons} ${course.totalLessons === 1 ? 'lesson' : 'lessons'}`}
          </p>
          {!course.locked && course.progressPct > 0 && (
            <div
              className="mt-2 flex items-center gap-2.5"
              role="progressbar"
              aria-valuenow={course.progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Course progress"
            >
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-3">
                <div
                  className="h-full rounded-full bg-accent transition-[width] duration-500 ease-out"
                  style={{ width: `${course.progressPct}%` }}
                />
              </div>
              <span className="shrink-0 text-caption font-semibold text-fg tabular-nums">{course.progressPct}%</span>
            </div>
          )}
        </div>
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
