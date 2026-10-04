import { describe, expect, it } from 'vitest'
import { commentSubtree, likePointsByAuthor, type CommentNode } from '../comment-tree'

const node = (id: string, parent_id: string | null, author_id = 'a', like_count = 0): CommentNode => ({
  id,
  parent_id,
  author_id,
  like_count,
})

describe('commentSubtree', () => {
  const comments = [
    node('c1', null),
    node('r1', 'c1'),
    node('r2', 'r1'),
    node('r3', 'c1'),
    node('c2', null),
    node('r4', 'c2'),
  ]

  it('returns the comment and all nested replies', () => {
    expect(commentSubtree(comments, 'c1').map((c) => c.id).sort()).toEqual(['c1', 'r1', 'r2', 'r3'])
  })

  it('returns just the comment when it has no replies', () => {
    expect(commentSubtree(comments, 'r2').map((c) => c.id)).toEqual(['r2'])
  })

  it('returns nothing for an unknown id', () => {
    expect(commentSubtree(comments, 'missing')).toEqual([])
  })
})

describe('likePointsByAuthor', () => {
  it('sums likes per author and skips unliked comments', () => {
    const totals = likePointsByAuthor([
      node('c1', null, 'ada', 3),
      node('r1', 'c1', 'bola', 2),
      node('r2', 'c1', 'ada', 1),
      node('r3', 'c1', 'chi', 0),
    ])
    expect(Object.fromEntries(totals)).toEqual({ ada: 4, bola: 2 })
  })
})
