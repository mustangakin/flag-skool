import 'server-only'

import { prisma } from '@/lib/prisma'
import { toPrefixOrQuery } from '@/server/agent/knowledge/chunk'
import type { CourseScope } from '@/server/agent/knowledge/scope'

export type KnowledgeHit = {
  chunkId: string
  kind: string
  refId: string
  courseId: string | null
  title: string
  content: string
  rank: number
}

const DEFAULT_LIMIT = 6

/**
 * Full-text search over the community's knowledge, filtered to the courses the
 * answer may use. Chunks with no course (posts, events, About) are always in
 * scope. Ranked by ts_rank_cd over an OR prefix query, so a natural-language
 * question still matches when only some words appear.
 */
export async function searchKnowledge(
  communityId: string,
  query: string,
  scope: CourseScope,
  limit = DEFAULT_LIMIT,
): Promise<KnowledgeHit[]> {
  const tsq = toPrefixOrQuery(query)
  if (!tsq) return []
  const rows = await prisma.$queryRaw<
    { id: string; kind: string; ref_id: string; course_id: string | null; title: string; content: string; rank: number }[]
  >`
    SELECT c.id, s.kind, s.ref_id, c.course_id, s.title, c.content,
           ts_rank_cd(c.fts, to_tsquery('english', ${tsq}))::float8 AS rank
    FROM knowledge_chunks c
    JOIN knowledge_sources s ON s.id = c.source_id
    WHERE c.community_id = ${communityId}::uuid
      AND (c.course_id IS NULL OR c.course_id = ANY(${scope.allowedCourseIds}::uuid[]))
      AND c.fts @@ to_tsquery('english', ${tsq})
    ORDER BY rank DESC
    LIMIT ${limit}
  `
  return rows.map((r) => ({
    chunkId: r.id,
    kind: r.kind,
    refId: r.ref_id,
    courseId: r.course_id,
    title: r.title,
    content: r.content,
    rank: r.rank,
  }))
}

/**
 * Locked courses that would have matched. Returns titles only — never content —
 * so Co-Host can say "that's covered in Masterclass (purchase to unlock)".
 */
export async function lockedCourseMatches(
  communityId: string,
  query: string,
  scope: CourseScope,
): Promise<{ title: string; reason: string }[]> {
  const tsq = toPrefixOrQuery(query)
  const lockedIds = scope.locked.map((l) => l.id)
  if (!tsq || lockedIds.length === 0) return []
  const rows = await prisma.$queryRaw<{ course_id: string }[]>`
    SELECT DISTINCT c.course_id
    FROM knowledge_chunks c
    WHERE c.community_id = ${communityId}::uuid
      AND c.course_id = ANY(${lockedIds}::uuid[])
      AND c.fts @@ to_tsquery('english', ${tsq})
    LIMIT 3
  `
  const byId = new Map(scope.locked.map((l) => [l.id, l]))
  return rows.flatMap((r) => {
    const l = byId.get(r.course_id)
    return l ? [{ title: l.title, reason: l.reason }] : []
  })
}
