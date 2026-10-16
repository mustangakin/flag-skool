/**
 * Display text + link for an in-app notification. Plain module shared by the
 * bell (server action) and the email digest.
 */

export const CLASSROOM_NOTIFICATION_KINDS = ['course_published', 'lesson_added'] as const
export type ClassroomNotificationKind = (typeof CLASSROOM_NOTIFICATION_KINDS)[number]

export function notificationText(kind: string, courseTitle?: string | null): string {
  switch (kind) {
    case 'like':
      return 'liked your post'
    case 'comment':
      return 'commented on your post'
    case 'reply':
      return 'replied to your comment'
    case 'course_published':
      return courseTitle ? `published a new course: ${courseTitle}` : 'published a new course'
    case 'lesson_added':
      return courseTitle ? `added a new lesson to ${courseTitle}` : 'added a new lesson'
    default:
      return 'interacted with you'
  }
}

/** Where clicking a notification goes, or null when there's nothing to open. */
export function notificationHref(input: {
  communitySlug: string
  postId: string | null
  courseSlug: string | null
}): string | null {
  if (input.courseSlug) return `/${input.communitySlug}/classroom/${input.courseSlug}`
  if (input.postId) return `/${input.communitySlug}/community/post/${input.postId}`
  return null
}
