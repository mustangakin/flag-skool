/** Serializable view models passed from server actions to feed UI components. */

export type AuthorView = {
  id: string
  name: string
  handle: string | null
  avatarUrl: string | null
  level: number
  isAdmin: boolean
}

export type CategoryView = {
  id: string
  name: string
  emoji: string | null
}

export type PostView = {
  id: string
  title: string | null
  body: string
  attachmentPath: string | null
  attachmentKind: 'image' | 'video' | 'link' | null
  isPinned: boolean
  likeCount: number
  commentCount: number
  likedByMe: boolean
  createdAt: string
  lastActivityAt: string
  author: AuthorView
  category: CategoryView | null
  recentCommenters: Pick<AuthorView, 'id' | 'name' | 'avatarUrl'>[]
}

export type CommentView = {
  id: string
  body: string
  createdAt: string
  likeCount: number
  likedByMe: boolean
  parentId: string | null
  author: AuthorView
}

export type FeedCursor = { lastActivityAt: string; id: string }

export type FeedPage = {
  posts: PostView[]
  pinned: PostView[]
  nextCursor: FeedCursor | null
}
