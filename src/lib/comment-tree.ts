/** Minimal comment shape needed to walk a post's reply tree. */
export type CommentNode = {
  id: string
  parent_id: string | null
  author_id: string
  like_count: number
}

/**
 * Every comment removed when `rootId` is deleted: the comment itself plus its whole
 * reply subtree (the FK cascades). Returns [] when the root isn't in `comments`.
 */
export function commentSubtree<T extends CommentNode>(comments: readonly T[], rootId: string): T[] {
  const root = comments.find((c) => c.id === rootId)
  if (!root) return []

  const childrenOf = new Map<string, T[]>()
  for (const c of comments) {
    if (!c.parent_id) continue
    childrenOf.set(c.parent_id, [...(childrenOf.get(c.parent_id) ?? []), c])
  }

  const out: T[] = []
  const queue: T[] = [root]
  while (queue.length > 0) {
    const next = queue.shift()!
    out.push(next)
    queue.push(...(childrenOf.get(next.id) ?? []))
  }
  return out
}

/** Like points to take back from each author when these comments disappear. */
export function likePointsByAuthor(comments: readonly CommentNode[]): Map<string, number> {
  const totals = new Map<string, number>()
  for (const c of comments) {
    if (c.like_count <= 0) continue
    totals.set(c.author_id, (totals.get(c.author_id) ?? 0) + c.like_count)
  }
  return totals
}
