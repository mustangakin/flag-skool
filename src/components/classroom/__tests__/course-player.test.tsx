import { describe, expect, test, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }))

const createLessonPage = vi.fn()
vi.mock('@/actions/lessons', () => ({
  createLessonPage: (...args: unknown[]) => createLessonPage(...args),
  saveLessonPage: vi.fn(),
  uploadLessonImage: vi.fn(),
  getSignedResourceUploadUrl: vi.fn(),
  getSignedVideoUploadUrl: vi.fn(),
  deleteLesson: vi.fn(),
  duplicateLesson: vi.fn(),
  moveLesson: vi.fn(),
  reorderLessons: vi.fn(),
  updateLesson: vi.fn(),
}))
vi.mock('@/actions/modules', () => ({
  createModule: vi.fn(),
  updateModule: vi.fn(),
  deleteModule: vi.fn(),
  reorderModules: vi.fn(),
}))
vi.mock('@/actions/progress', () => ({ saveProgress: vi.fn() }))

import { CoursePlayer, type CoursePlayerModule, type FullLessonData } from '../course-player'

function lesson(id: string, title: string, extra: Partial<FullLessonData> = {}): FullLessonData {
  return { id, title, sort_order: 0, published: true, content_html: `<p>${title} body</p>`, ...extra }
}

function mod(lessons: FullLessonData[]): CoursePlayerModule {
  return { id: 'm1', title: 'Course Content', sort_order: 0, lessons }
}

const base = {
  courseId: 'c1',
  courseSlug: 'intro',
  courseTitle: 'Intro',
  communitySlug: 'flag-skool',
  initialCompletedIds: [],
}

describe('CoursePlayer', () => {
  beforeEach(() => {
    refresh.mockReset()
    createLessonPage.mockReset()
  })

  test('Add page edits the new page once it arrives, never the first lesson', async () => {
    createLessonPage.mockResolvedValue({ success: true, lessonId: 'new', courseSlug: 'intro' })
    const first = [mod([lesson('a', 'Welcome')])]
    const { rerender } = render(<CoursePlayer {...base} modules={first} isAdmin />)

    await userEvent.click(screen.getByRole('button', { name: 'Course options' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Add page' }))

    // Before the refresh lands there is no editor, so nothing can overwrite "Welcome".
    await waitFor(() => expect(screen.getByText('Creating page…')).toBeTruthy())
    expect(screen.queryByRole('textbox', { name: 'Page title' })).toBeNull()
    expect(refresh).toHaveBeenCalled()

    // What router.refresh() does: same component, new props.
    rerender(
      <CoursePlayer {...base} modules={[mod([lesson('a', 'Welcome'), lesson('new', 'New page')])]} isAdmin />,
    )
    const titleInput = screen.getByRole('textbox', { name: 'Page title' }) as HTMLInputElement
    expect(titleInput.value).toBe('New page')
  })

  test('members never see unpublished pages and progress ignores them', () => {
    const modules = [mod([lesson('a', 'Welcome'), lesson('d', 'Secret draft', { published: false })])]
    render(<CoursePlayer {...base} modules={modules} isAdmin={false} initialCompletedIds={['a']} />)

    expect(screen.queryByText('Secret draft')).toBeNull()
    const progress = screen.getByRole('progressbar', { name: 'Course progress' })
    expect(progress.getAttribute('aria-valuenow')).toBe('100')
  })

  test('admins see drafts marked as such', () => {
    const modules = [mod([lesson('d', 'Secret draft', { published: false })])]
    render(<CoursePlayer {...base} modules={modules} isAdmin />)

    expect(screen.getAllByText('Secret draft').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Draft').length).toBeGreaterThan(0)
  })
})
