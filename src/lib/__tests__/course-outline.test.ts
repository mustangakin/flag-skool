import { describe, expect, it } from 'vitest'
import { moveLessonTo, moveFolderTo, siblingIndex, type OutlineModule } from '@/lib/course-outline'

const outline: OutlineModule[] = [
  { id: 'm1', lessons: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] },
  { id: 'm2', lessons: [{ id: 'd' }] },
]

const ids = (mods: OutlineModule[]) => mods.map((m) => `${m.id}:${m.lessons.map((l) => l.id).join('')}`)

describe('moveLessonTo', () => {
  it('reorders inside a folder', () => {
    expect(ids(moveLessonTo(outline, 'c', 'm1', 0))).toEqual(['m1:cab', 'm2:d'])
    expect(ids(moveLessonTo(outline, 'a', 'm1', 2))).toEqual(['m1:bca', 'm2:d'])
  })

  it('moves a page into another folder at an index', () => {
    expect(ids(moveLessonTo(outline, 'b', 'm2', 0))).toEqual(['m1:ac', 'm2:bd'])
    expect(ids(moveLessonTo(outline, 'b', 'm2', 1))).toEqual(['m1:ac', 'm2:db'])
  })

  it('clamps the index', () => {
    expect(ids(moveLessonTo(outline, 'a', 'm2', 99))).toEqual(['m1:bc', 'm2:da'])
    expect(ids(moveLessonTo(outline, 'd', 'm1', -5))).toEqual(['m1:dabc', 'm2:'])
  })

  it('does not mutate its input', () => {
    moveLessonTo(outline, 'a', 'm2', 0)
    expect(ids(outline)).toEqual(['m1:abc', 'm2:d'])
  })

  it('returns the outline unchanged for unknown ids', () => {
    expect(moveLessonTo(outline, 'zz', 'm1', 0)).toBe(outline)
    expect(moveLessonTo(outline, 'a', 'zz', 0)).toBe(outline)
  })
})

describe('siblingIndex', () => {
  it('is the drop position among the other pages, which is what moveLesson expects', () => {
    // Dragging "a" onto "c" in the same folder lands it before "c".
    expect(siblingIndex(outline[0].lessons, 'a', 'c')).toBe(1)
    // Dragging "d" onto "b" from another folder.
    expect(siblingIndex(outline[0].lessons, 'd', 'b')).toBe(1)
    // Dropped on the folder itself: append.
    expect(siblingIndex(outline[0].lessons, 'd', null)).toBe(3)
  })
})

describe('moveFolderTo', () => {
  it('reorders folders', () => {
    expect(moveFolderTo(outline, 'm2', 0).map((m) => m.id)).toEqual(['m2', 'm1'])
    expect(moveFolderTo(outline, 'm1', 1).map((m) => m.id)).toEqual(['m2', 'm1'])
  })
})
