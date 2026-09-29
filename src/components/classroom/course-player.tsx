'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ChevronLeft, FileText } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import { CourseSidebar, type SidebarModule } from './course-sidebar'
import { PageViewer } from './page-viewer'
import { PageEditor, type SavedLessonPage } from './page-editor'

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
  published: boolean
  content_html?: string | null
  video_storage_path?: string | null
  transcript?: string | null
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
  initialViewAsMember?: boolean
  signedVideoUrls?: Record<string, string>
  signedResourceUrls?: Record<string, string>
}

/** The lesson id in a `/…/classroom/<course>/<lesson>` path, if there is one. */
function lessonIdFromPath(pathname: string, courseSlug: string): string | null {
  const parts = pathname.split('/').filter(Boolean)
  const courseIndex = parts.indexOf(courseSlug)
  return courseIndex >= 0 ? (parts[courseIndex + 1] ?? null) : null
}

export function CoursePlayer({
  courseId,
  courseSlug,
  courseTitle,
  communitySlug,
  modules: serverModules,
  initialLessonId,
  initialCompletedIds,
  isAdmin,
  initialViewAsMember = false,
  signedVideoUrls = {},
  signedResourceUrls = {},
}: CoursePlayerProps) {
  const router = useRouter()

  // Lessons always come from the server props, so router.refresh() shows new
  // pages and folders. Saved edits overlay them until the refresh lands.
  const [savedEdits, setSavedEdits] = useState<Record<string, SavedLessonPage>>({})
  const [viewAsMember, setViewAsMember] = useState(initialViewAsMember)
  const [activeLessonId, setActiveLessonId] = useState<string>(
    initialLessonId || serverModules.flatMap((m) => m.lessons)[0]?.id || '',
  )
  // A page created from the sidebar exists on the server before it reaches our props.
  const [pendingLessonId, setPendingLessonId] = useState<string | null>(null)
  const [completedIds, setCompletedIds] = useState<string[]>(initialCompletedIds)
  const [isEditing, setIsEditing] = useState(false)

  const effectiveIsAdmin = isAdmin && !viewAsMember

  const modules: CoursePlayerModule[] = serverModules.map((mod) => ({
    ...mod,
    lessons: mod.lessons
      .map((l) => (savedEdits[l.id] ? { ...l, ...savedEdits[l.id] } : l))
      .filter((l) => effectiveIsAdmin || l.published),
  }))
  const allLessons = modules.flatMap((m) => m.lessons)
  const isPending = pendingLessonId !== null && pendingLessonId === activeLessonId
  const activeLesson =
    allLessons.find((l) => l.id === activeLessonId) ?? (isPending ? undefined : allLessons[0])

  const publishedLessons = allLessons.filter((l) => l.published)
  const completedCount = completedIds.filter((id) => publishedLessons.some((l) => l.id === id)).length
  const progressPct =
    publishedLessons.length > 0 ? Math.round((completedCount / publishedLessons.length) * 100) : 0

  const activeIndex = activeLesson ? allLessons.findIndex((l) => l.id === activeLesson.id) : -1
  const prevLesson = activeIndex > 0 ? allLessons[activeIndex - 1] : undefined
  const nextLesson = activeIndex >= 0 ? allLessons[activeIndex + 1] : undefined

  // Back/Forward change the URL we pushed; follow it.
  useEffect(() => {
    function handlePopState() {
      const id = lessonIdFromPath(window.location.pathname, courseSlug)
      if (id) setActiveLessonId(id)
      setIsEditing(false)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [courseSlug])

  function lessonPath(id: string) {
    return `/${communitySlug}/classroom/${courseSlug}/${id}`
  }

  function handleSelectLesson(id: string) {
    setActiveLessonId(id)
    setIsEditing(false)
    window.history.pushState(null, '', lessonPath(id))
  }

  function handleLessonCreated(newLessonId: string) {
    setPendingLessonId(newLessonId)
    setActiveLessonId(newLessonId)
    setIsEditing(true)
    window.history.pushState(null, '', lessonPath(newLessonId))
    router.refresh()
  }

  function handleLessonRemoved(removedId: string) {
    if (removedId === activeLessonId) {
      const fallback = allLessons.find((l) => l.id !== removedId)
      setActiveLessonId(fallback?.id ?? '')
      setIsEditing(false)
      window.history.replaceState(
        null,
        '',
        fallback ? lessonPath(fallback.id) : `/${communitySlug}/classroom/${courseSlug}`,
      )
    }
    router.refresh()
  }

  function handleSaved(lessonId: string, updated: SavedLessonPage) {
    setSavedEdits((prev) => ({ ...prev, [lessonId]: updated }))
    setIsEditing(false)
    router.refresh()
  }

  function handleToggleCompleted(lessonId: string, next: boolean) {
    setCompletedIds((prev) =>
      next ? [...new Set([...prev, lessonId])] : prev.filter((id) => id !== lessonId),
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link
          href={`/${communitySlug}/classroom`}
          className="-ml-1 inline-flex min-h-9 items-center gap-1 rounded-md pr-2 text-sm text-fg-muted transition-colors hover:text-fg"
        >
          <ChevronLeft size={16} aria-hidden />
          Classroom
        </Link>

        {viewAsMember && (
          <button
            type="button"
            onClick={() => setViewAsMember(false)}
            className="inline-flex h-8 items-center rounded-md bg-accent-soft px-3 text-sm font-semibold text-fg hover:bg-accent/15"
          >
            Viewing as a member · Exit
          </button>
        )}
      </div>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-10">
        <CourseSidebar
          courseId={courseId}
          courseTitle={courseTitle}
          modules={modules}
          currentLessonId={activeLesson?.id ?? ''}
          completedLessonIds={completedIds}
          progressPct={progressPct}
          isAdmin={effectiveIsAdmin}
          canPreviewAsMember={isAdmin}
          viewAsMember={viewAsMember}
          onToggleViewAsMember={() => setViewAsMember((prev) => !prev)}
          onSelectLesson={handleSelectLesson}
          onLessonCreated={handleLessonCreated}
          onLessonRemoved={handleLessonRemoved}
          onEditLesson={(id) => {
            handleSelectLesson(id)
            setIsEditing(true)
          }}
        />

        <main className="min-w-0 flex-1">
          {isPending && !activeLesson ? (
            <p role="status" className="py-16 text-center text-sm text-fg-muted">
              Creating page…
            </p>
          ) : activeLesson ? (
            isEditing && effectiveIsAdmin ? (
              <PageEditor
                key={`edit-${activeLesson.id}`}
                lessonId={activeLesson.id}
                initialTitle={activeLesson.title}
                initialContent={activeLesson.content_html || ''}
                initialVideoUrl={activeLesson.video_storage_path}
                initialPublished={activeLesson.published}
                initialTranscript={activeLesson.transcript}
                initialResources={activeLesson.resources}
                initialDurationSeconds={activeLesson.duration_seconds}
                signedVideoUrl={signedVideoUrls[activeLesson.id]}
                onSave={(updated) => handleSaved(activeLesson.id, updated)}
                onCancel={() => setIsEditing(false)}
              />
            ) : (
              <PageViewer
                key={`view-${activeLesson.id}`}
                lessonId={activeLesson.id}
                title={activeLesson.title}
                published={activeLesson.published}
                contentHtml={activeLesson.content_html}
                videoUrl={activeLesson.video_storage_path}
                signedVideoUrl={signedVideoUrls[activeLesson.id]}
                transcript={activeLesson.transcript}
                resources={activeLesson.resources}
                signedResourceUrls={signedResourceUrls}
                canEdit={effectiveIsAdmin}
                initialCompleted={completedIds.includes(activeLesson.id)}
                prevLesson={prevLesson ? { id: prevLesson.id, title: prevLesson.title } : null}
                nextLesson={nextLesson ? { id: nextLesson.id, title: nextLesson.title } : null}
                onStartEditing={() => setIsEditing(true)}
                onToggleCompleted={(next) => handleToggleCompleted(activeLesson.id, next)}
                onGoToLesson={handleSelectLesson}
              />
            )
          ) : (
            <div className="rounded-card border border-dashed border-border-strong">
              <EmptyState
                icon={FileText}
                title="No pages in this course yet"
                description={
                  effectiveIsAdmin
                    ? 'Use the … menu next to the course title to add your first page.'
                    : 'Lessons will appear here as soon as they are published.'
                }
              />
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
