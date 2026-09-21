import { describe, expect, test } from 'vitest'
import { buildActivityGrid, contributionLabel, WEEKS } from '../activity-grid'

describe('buildActivityGrid', () => {
  // 2026-09-21 is a Monday.
  const today = '2026-09-21'

  test('lays out 53 Sunday-first weeks ending with the week that holds today', () => {
    const grid = buildActivityGrid([], today)
    expect(grid.weeks).toHaveLength(WEEKS)
    for (const week of grid.weeks) expect(week).toHaveLength(7)

    const last = grid.weeks[WEEKS - 1]
    expect(last[0]?.date).toBe('2026-09-20') // Sunday
    expect(last[1]?.date).toBe(today)
    // Days after today are blank, not zero.
    expect(last.slice(2)).toEqual([null, null, null, null, null])

    expect(grid.weeks[0][0]?.date).toBe('2025-09-21') // Sunday, 52 weeks earlier
  })

  test('counts only days inside the grid toward the total', () => {
    const grid = buildActivityGrid(
      [
        { date: '2026-09-21', count: 2 },
        { date: '2026-01-05', count: 3 },
        { date: '2024-01-01', count: 50 }, // too old
        { date: '2026-09-25', count: 9 }, // future
      ],
      today,
    )
    expect(grid.total).toBe(5)
    expect(grid.weeks[WEEKS - 1][1]).toMatchObject({ count: 2 })
  })

  test('shades days on a 0–4 scale relative to the busiest day', () => {
    const grid = buildActivityGrid(
      [
        { date: '2026-09-14', count: 1 },
        { date: '2026-09-15', count: 4 },
        { date: '2026-09-16', count: 8 },
      ],
      today,
    )
    const week = grid.weeks[WEEKS - 2]
    expect(week[0]?.level).toBe(0) // Sunday 13th, nothing
    expect(week[1]?.level).toBe(1)
    expect(week[2]?.level).toBe(2)
    expect(week[3]?.level).toBe(4)
  })

  test('labels each month at the first week that starts in it, dropping a cramped first label', () => {
    const grid = buildActivityGrid([], today)
    const labels = grid.months.map((m) => m.label)
    expect(labels[0]).toBe('Oct')
    expect(labels.at(-1)).toBe('Sep')
    expect(labels).toHaveLength(12)
    expect(grid.months[0].week).toBe(2) // Sun Oct 5, 2025
    for (let i = 1; i < grid.months.length; i++) {
      expect(grid.months[i].week - grid.months[i - 1].week).toBeGreaterThanOrEqual(3)
    }
  })
})

describe('contributionLabel', () => {
  test('reads like GitHub', () => {
    expect(contributionLabel(0, '2026-09-21')).toBe('No contributions on Sep 21, 2026')
    expect(contributionLabel(1, '2026-09-21')).toBe('1 contribution on Sep 21, 2026')
    expect(contributionLabel(4, '2026-01-02')).toBe('4 contributions on Jan 2, 2026')
  })
})
