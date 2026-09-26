/**
 * Pure reordering for the classroom sidebar. The optimistic UI and the server
 * (`moveLesson` / `reorderModules`) agree on one rule: remove the item, then
 * insert it at `index` among what is left.
 */

export type OutlineModule<L extends { id: string } = { id: string }> = { id: string; lessons: L[] }

function clamp(index: number, max: number): number {
  return Math.max(0, Math.min(Math.trunc(index), max))
}

/** Move a page to `index` within `targetModuleId` (same folder = reorder). */
export function moveLessonTo<L extends { id: string }, M extends OutlineModule<L>>(
  modules: M[],
  lessonId: string,
  targetModuleId: string,
  index: number,
): M[] {
  const lesson = modules.flatMap((m) => m.lessons).find((l) => l.id === lessonId)
  if (!lesson || !modules.some((m) => m.id === targetModuleId)) return modules

  return modules.map((m) => {
    const rest = m.lessons.filter((l) => l.id !== lessonId)
    if (m.id !== targetModuleId) return rest.length === m.lessons.length ? m : { ...m, lessons: rest }
    const at = clamp(index, rest.length)
    return { ...m, lessons: [...rest.slice(0, at), lesson, ...rest.slice(at)] }
  })
}

/**
 * Where a dragged page lands among a folder's other pages: just before
 * `beforeLessonId`, or at the end when dropped on the folder itself.
 */
export function siblingIndex(
  lessons: Array<{ id: string }>,
  draggedId: string,
  beforeLessonId: string | null,
): number {
  const rest = lessons.filter((l) => l.id !== draggedId)
  if (beforeLessonId === null) return rest.length
  const at = rest.findIndex((l) => l.id === beforeLessonId)
  return at === -1 ? rest.length : at
}

/** Move a folder to `index` among the other folders. */
export function moveFolderTo<M extends { id: string }>(modules: M[], folderId: string, index: number): M[] {
  const folder = modules.find((m) => m.id === folderId)
  if (!folder) return modules
  const rest = modules.filter((m) => m.id !== folderId)
  const at = clamp(index, rest.length)
  return [...rest.slice(0, at), folder, ...rest.slice(at)]
}
