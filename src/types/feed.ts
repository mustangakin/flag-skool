/** Serializable view models passed from server actions to feed UI components. */

import type { PostMediaItem } from '@/lib/post-media'
import type { CommunityRole } from '@/lib/community-roles'

export type AuthorView = {
  id: string
  name: string
  handle: string | null
  avatarUrl: string | null
  level: number
  /** Staff role in the community the content belongs to; null for members. */
  role: CommunityRole | null
}

export type CategoryView = {
  id: string
  name: string
  emoji: string | null
}

export type PollOptionView = {
  id: string
  text: string
  voteCount: number
  percentage: number
}

export type PollView = {
  id: string
  options: PollOptionView[]
  totalVotes: number
  myVoteOptionId: string | null
}

export type PostView = {
  id: string
  title: string | null
  body: string
  media: PostMediaItem[]
  poll: PollView | null
  isPinned: boolean
  likeCount: number
  commentCount: number
  likedByMe: boolean
  createdAt: string
  lastActivityAt: string
  author: AuthorView
  category: CategoryView | null
  recentCommenters: Pick<AuthorView, 'id' | 'name' | 'avatarUrl'>[]
  /** A public Co-Host answer is attached to this post or one of its comments. */
  cohostAnswered?: boolean
}

export type CommentView = {
  id: string
  body: string
  createdAt: string
  likeCount: number
  likedByMe: boolean
  parentId: string | null
  /** Admin-pinned to the top of the thread (top-level comments only, one per post). */
  isPinned: boolean
  author: AuthorView
}

export type FeedPage = {
  posts: PostView[]
  /** Pinned posts: on page 1 only. */
  pinned: PostView[]
  /** The page returned (out-of-range requests are clamped), 1-based. */
  page: number
  /** At least 1, even for an empty feed. */
  totalPages: number
}
