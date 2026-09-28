import { prisma } from '@/lib/prisma'
import { getUserCommunities, mergeUserCommunities, type SwitcherCommunity } from '@/lib/community'
import { excerpt } from '@/lib/utils'

const MAX_COURSES = 12
const MAX_ACTIVITY = 8

export type DashboardCourse = {
  id: string
  title: string
  slug: string
  thumbnailUrl: string | null
  communitySlug: string
  communityName: string
  completedLessons: number
  totalLessons: number
  progressPct: number
}

export type DashboardActivity = {
  postId: string
  title: string | null
  excerpt: string
  communitySlug: string
  communityName: string
  authorName: string
  authorAvatarUrl: string | null
  commentCount: number
  createdAt: string
}

export type StudentDashboard = {
  communities: SwitcherCommunity[]
  courses: DashboardCourse[]
  activity: DashboardActivity[]
}

/**
 * The course the dashboard should offer to resume. Courses arrive most-recent
 * first; an in-progress one wins, then one not started yet. Finished or empty
 * courses are never offered.
 */
export function pickContinueCourse(courses: DashboardCourse[]): DashboardCourse | null {
  const open = courses.filter((c) => c.totalLessons > 0 && c.completedLessons < c.totalLessons)
  return open.find((c) => c.completedLessons > 0) ?? open[0] ?? null
}

/** Completed/total lessons and a 0–100 percentage. Unknown lesson ids are ignored. */
export function summarizeProgress(
  lessonIds: string[],
  completedIds: ReadonlySet<string>,
): { completed: number; total: number; pct: number } {
  const total = lessonIds.length
  const completed = lessonIds.filter((id) => completedIds.has(id)).length
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0
  return { completed, total, pct }
}

/**
 * Everything the student dashboard shows, in three bounded queries after the
 * community lookup: courses the user has enrolled in or started (published,
 * in a community they belong to), their completed lessons, and recent posts
 * across their communities.
 */
export async function getStudentDashboard(userId: string): Promise<StudentDashboard> {
  const communities = mergeUserCommunities(await getUserCommunities(userId))
  if (communities.length === 0) return { communities, courses: [], activity: [] }

  const communityIds = communities.map((c) => c.id)

  const [courses, posts] = await Promise.all([
    prisma.course.findMany({
      where: {
        community_id: { in: communityIds },
        status: 'published',
        OR: [
          { enrollments: { some: { user_id: userId, status: 'active' } } },
          { modules: { some: { lessons: { some: { progress: { some: { user_id: userId } } } } } } },
        ],
      },
      orderBy: { updated_at: 'desc' },
      take: MAX_COURSES,
      select: {
        id: true,
        title: true,
        slug: true,
        thumbnail_url: true,
        community: { select: { slug: true, name: true } },
        modules: { select: { lessons: { select: { id: true } } } },
      },
    }),
    prisma.post.findMany({
      where: { community_id: { in: communityIds } },
      orderBy: { created_at: 'desc' },
      take: MAX_ACTIVITY,
      select: {
        id: true,
        title: true,
        body: true,
        comment_count: true,
        created_at: true,
        community: { select: { slug: true, name: true } },
        author: { select: { full_name: true, avatar_url: true } },
      },
    }),
  ])

  const lessonIds = courses.flatMap((c) => c.modules.flatMap((m) => m.lessons.map((l) => l.id)))
  const completedRows =
    lessonIds.length > 0
      ? await prisma.lessonProgress.findMany({
          where: { user_id: userId, completed: true, lesson_id: { in: lessonIds } },
          select: { lesson_id: true },
        })
      : []
  const completedIds = new Set(completedRows.map((r) => r.lesson_id))

  return {
    communities,
    courses: courses
      .filter((c) => c.community !== null)
      .map((c) => {
        const progress = summarizeProgress(
          c.modules.flatMap((m) => m.lessons.map((l) => l.id)),
          completedIds,
        )
        return {
          id: c.id,
          title: c.title,
          slug: c.slug,
          thumbnailUrl: c.thumbnail_url,
          communitySlug: c.community!.slug,
          communityName: c.community!.name,
          completedLessons: progress.completed,
          totalLessons: progress.total,
          progressPct: progress.pct,
        }
      }),
    activity: posts.map((p) => ({
      postId: p.id,
      title: p.title,
      excerpt: excerpt(p.body),
      communitySlug: p.community.slug,
      communityName: p.community.name,
      authorName: p.author.full_name ?? 'Member',
      authorAvatarUrl: p.author.avatar_url,
      commentCount: p.comment_count,
      createdAt: p.created_at.toISOString(),
    })),
  }
}
