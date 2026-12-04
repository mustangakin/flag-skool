/** A page number to link, or a gap shown as "…". */
export type PageItem = number | 'gap'

/**
 * Page links for a numbered pager: always the first and last page, plus
 * `siblings` pages either side of the current one, with gaps between.
 * e.g. current 7 of 14 → 1 … 6 7 8 … 14. A gap never hides a single page
 * (1 2 3 rather than 1 … 3).
 */
export function pageItems(current: number, total: number, siblings = 1): PageItem[] {
  if (total <= 1) return [1]
  // Short pagers list every page: first, last, current ± siblings and two gaps' worth.
  if (total <= 2 * siblings + 5) return Array.from({ length: total }, (_, i) => i + 1)
  const start = Math.max(2, current - siblings)
  const end = Math.min(total - 1, current + siblings)

  const items: PageItem[] = [1]
  if (start === 3) items.push(2)
  else if (start > 3) items.push('gap')
  for (let p = start; p <= end; p++) items.push(p)
  if (end === total - 2) items.push(total - 1)
  else if (end < total - 2) items.push('gap')
  items.push(total)
  return items
}

/** Parse a `?page=` value: a positive integer, else 1. */
export function parsePageParam(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value
  const n = Number(raw)
  return Number.isInteger(n) && n >= 1 ? n : 1
}
