/**
 * Display text + link for an in-app notification. Plain module shared by the
 * bell (server action) and the email digest.
 */

export const CLASSROOM_NOTIFICATION_KINDS = ['course_published', 'lesson_added'] as const
export type ClassroomNotificationKind = (typeof CLASSROOM_NOTIFICATION_KINDS)[number]

export function notificationText(kind: string, courseTitleOrOptions?: string | null | { onComment?: boolean }): string {
  const courseTitle = typeof courseTitleOrOptions === 'string' ? courseTitleOrOptions : null
  const onComment = typeof courseTitleOrOptions === 'object' && courseTitleOrOptions?.onComment
  switch (kind) {
    case 'like':
      return onComment ? 'liked your comment' : 'liked your post'
    case 'comment':
      return 'commented on your post'
    case 'reply':
      return 'replied to your comment'
    case 'mention':
      return 'mentioned you'
    case 'agent_answer':
      return 'answered your question'
    case 'agent_escalation':
      return 'flagged a question for the team'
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
  communitySlug: string | null
  postId: string | null
  courseSlug?: string | null
}): string | null {
  if (!input.communitySlug) return null
  if (input.courseSlug) return `/${input.communitySlug}/classroom/${input.courseSlug}`
  if (input.postId) return `/${input.communitySlug}/community/post/${input.postId}`
  return null
}
