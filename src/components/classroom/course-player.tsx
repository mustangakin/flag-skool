'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { CourseSidebar, type SidebarModule } from './course-sidebar'
import { PageViewer } from './page-viewer'
import { PageEditor } from './page-editor'

export interface LessonResourceItem {
  id?: string
  title: string
  file_storage_path: string
  file_type: string
}

export interface FullLessonData {
  id: string
  title: string
  sort_order: number
  description?: string | null
  content_html?: string | null
  video_storage_path?: string | null
  is_preview?: boolean
  duration_seconds?: number | null
  resources?: LessonResourceItem[]
}

export type CoursePlayerModule = Omit<SidebarModule, 'lessons'> & { lessons: FullLessonData[] }

interface CoursePlayerProps {
  courseId: string
  courseSlug: string
  courseTitle: string
  communitySlug: string
  modules: CoursePlayerModule[]
  initialLessonId?: string
  initialCompletedIds: string[]
  isAdmin: boolean
  signedVideoUrls?: Record<string, string>
}

export function CoursePlayer({
  courseId,
  courseSlug,
  courseTitle,
  communitySlug,
  modules: initialModules,
  initialLessonId,
  initialCompletedIds,
  isAdmin,
  signedVideoUrls = {},
}: CoursePlayerProps) {
  const router = useRouter()
  const [modules, setModules] = useState(initialModules)

  const allLessons = modules.flatMap((m) => m.lessons)
  const [activeLessonId, setActiveLessonId] = useState<string>(
    initialLessonId || allLessons[0]?.id || '',
  )

  const [completedIds, setCompletedIds] = useState<string[]>(initialCompletedIds)
  const [isEditing, setIsEditing] = useState(false)
  const [viewAsMember, setViewAsMember] = useState(false)

  const activeLesson = allLessons.find((l) => l.id === activeLessonId) || allLessons[0]

  const totalLessons = allLessons.length
  const completedCount = completedIds.filter((id) => allLessons.some((l) => l.id === id)).length
  const progressPct = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0

  function handleSelectLesson(id: string) {
    setActiveLessonId(id)
    setIsEditing(false)
    window.history.pushState(null, '', `/${communitySlug}/classroom/${courseSlug}/${id}`)
  }

  function handleLessonCreated(newLessonId: string) {
    setActiveLessonId(newLessonId)
    setIsEditing(true)
    router.refresh()
  }

  function handleSaved(updated: {
    title: string
    content_html: string
    video_url: string
    is_preview: boolean
    transcript?: string
    resources?: LessonResourceItem[]
  }) {
    setModules((prev) =>
      prev.map((mod) => ({
        ...mod,
        lessons: mod.lessons.map((l) =>
          l.id === activeLessonId
            ? {
                ...l,
                title: updated.title,
                content_html: updated.content_html,
                video_storage_path: updated.video_url,
                is_preview: updated.is_preview,
                description: updated.transcript ?? l.description,
                resources: updated.resources ?? l.resources,
              }
            : l,
        ),
      })),
    )
    setIsEditing(false)
    router.refresh()
  }

  function handleToggleCompleted(next: boolean) {
    if (!activeLesson) return
    setCompletedIds((prev) =>
      next ? [...prev, activeLesson.id] : prev.filter((id) => id !== activeLesson.id),
    )
  }

  const effectiveIsAdmin = isAdmin && !viewAsMember

  return (
    <div className="space-y-4">
      {/* Top Breadcrumb */}
      <div className="flex items-center justify-between">
        <Link
          href={`/${communitySlug}/classroom`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted transition-colors hover:text-fg"
        >
          ← Back to Classroom
        </Link>

        {viewAsMember && (
          <span className="rounded-pill bg-accent/15 px-3 py-1 text-xs font-semibold text-accent">
            Viewing as member
          </span>
        )}
      </div>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        {/* Left Sidebar */}
        <CourseSidebar
          courseId={courseId}
          courseSlug={courseSlug}
          courseTitle={courseTitle}
          communitySlug={communitySlug}
          modules={modules}
          currentLessonId={activeLessonId}
          completedLessonIds={completedIds}
          progressPct={progressPct}
          isAdmin={isAdmin}
          viewAsMember={viewAsMember}
          onToggleViewAsMember={() => setViewAsMember((prev) => !prev)}
          onSelectLesson={handleSelectLesson}
          onLessonCreated={handleLessonCreated}
        />

        {/* Right Content Area */}
        <main className="min-w-0 flex-1">
          {activeLesson ? (
            isEditing && effectiveIsAdmin ? (
              <PageEditor
                key={`edit-${activeLesson.id}`}
                lessonId={activeLesson.id}
                initialTitle={activeLesson.title}
                initialContent={activeLesson.content_html || ''}
                initialVideoUrl={activeLesson.video_storage_path}
                initialPublished={activeLesson.is_preview ?? true}
                initialTranscript={activeLesson.description}
                initialResources={activeLesson.resources}
                initialDurationSeconds={activeLesson.duration_seconds}
                onSave={handleSaved}
                onCancel={() => setIsEditing(false)}
              />
            ) : (
              <PageViewer
                key={`view-${activeLesson.id}`}
                lessonId={activeLesson.id}
                title={activeLesson.title}
                contentHtml={activeLesson.content_html}
                videoUrl={activeLesson.video_storage_path}
                signedVideoUrl={signedVideoUrls[activeLesson.id]}
                transcript={activeLesson.description}
                resources={activeLesson.resources}
                durationSeconds={activeLesson.duration_seconds}
                canEdit={effectiveIsAdmin}
                initialCompleted={completedIds.includes(activeLesson.id)}
                onStartEditing={() => setIsEditing(true)}
                onToggleCompleted={handleToggleCompleted}
              />
            )
          ) : (
            <div className="rounded-card border border-border bg-surface p-12 text-center shadow-card">
              <h3 className="text-base font-bold text-fg">No pages in this course yet</h3>
              <p className="mt-1.5 text-xs text-fg-muted">
                {effectiveIsAdmin
                  ? 'Use the sidebar menu to add your first page.'
                  : 'Check back soon for upcoming lessons.'}
              </p>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
