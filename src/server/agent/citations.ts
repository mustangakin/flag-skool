/**
 * Server-side check on the model's citations. The model may only cite chunks
 * that a retrieval tool returned in THIS run (so it can't invent sources or
 * cite something it never saw), and every cited chunk must be in the answer's
 * course scope. Pure.
 */
export type SeenChunk = { chunkId: string; kind: string; refId: string; courseId: string | null; title: string }

export type CitationCheck =
  | { ok: true; citations: SeenChunk[] }
  | { ok: false; reason: 'unknown_chunk' | 'out_of_scope'; chunkId: string }

export function checkCitations(
  citedIds: string[],
  seen: Map<string, SeenChunk>,
  allowedCourseIds: Set<string>,
): CitationCheck {
  const out: SeenChunk[] = []
  const used = new Set<string>()
  for (const id of citedIds) {
    if (used.has(id)) continue
    used.add(id)
    const chunk = seen.get(id)
    if (!chunk) return { ok: false, reason: 'unknown_chunk', chunkId: id }
    if (chunk.courseId && !allowedCourseIds.has(chunk.courseId)) {
      return { ok: false, reason: 'out_of_scope', chunkId: id }
    }
    out.push(chunk)
  }
  return { ok: true, citations: dedupeBySource(out) }
}

/** One citation per source (several chunks of one lesson read as one link). */
function dedupeBySource(chunks: SeenChunk[]): SeenChunk[] {
  const seen = new Set<string>()
  return chunks.filter((c) => {
    const key = `${c.kind}:${c.refId}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
