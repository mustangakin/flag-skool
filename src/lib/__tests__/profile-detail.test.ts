import { describe, expect, test, vi } from 'vitest'

// The module reaches for the Prisma client at import time; the function under
// test is pure, so a stub is enough.
vi.mock('@/lib/prisma', () => ({ prisma: {} }))

import { selectVisibleCommunities } from '@/lib/profile-detail'

type Row = Parameters<typeof selectVisibleCommunities>[0][number]

function row(
  id: string,
  name: string,
  opts: { private?: boolean; members?: number; icon?: string | null } = {},
): Row {
  return {
    community: {
      id,
      slug: name.toLowerCase().replace(/\s+/g, '-'),
      name,
      icon_path: opts.icon ?? null,
      is_private: opts.private ?? false,
      _count: { memberships: opts.members ?? 1 },
    },
  }
}

describe('selectVisibleCommunities', () => {
  test('puts the groups the viewer shares first and labels them', () => {
    const result = selectVisibleCommunities(
      [row('a', 'Alpha', { members: 500 }), row('b', 'Beta', { members: 10 })],
      ['b'],
      false,
    )

    expect(result.map((c) => c.name)).toEqual(['Beta', 'Alpha'])
    expect(result[0].inCommon).toBe(true)
    expect(result[1].inCommon).toBe(false)
  })

  test('hides a private group the viewer is not in', () => {
    const result = selectVisibleCommunities(
      [row('a', 'Public Group'), row('b', 'Secret Group', { private: true })],
      [],
      false,
    )

    expect(result.map((c) => c.name)).toEqual(['Public Group'])
  })

  test('shows a private group when the viewer is in it too', () => {
    const result = selectVisibleCommunities([row('b', 'Secret Group', { private: true })], ['b'], false)

    expect(result).toHaveLength(1)
    expect(result[0].inCommon).toBe(true)
  })

  test('shows all of your own groups, private included, and marks none in common', () => {
    const result = selectVisibleCommunities(
      [row('a', 'Public Group'), row('b', 'Secret Group', { private: true })],
      [],
      true,
    )

    expect(result).toHaveLength(2)
    expect(result.every((c) => !c.inCommon)).toBe(true)
  })

  test('orders by member count, then name, within the same in-common group', () => {
    const result = selectVisibleCommunities(
      [
        row('a', 'Zulu', { members: 50 }),
        row('b', 'Alpha', { members: 50 }),
        row('c', 'Mike', { members: 900 }),
      ],
      [],
      false,
    )

    expect(result.map((c) => c.name)).toEqual(['Mike', 'Alpha', 'Zulu'])
  })

  test('maps the icon path through for rendering', () => {
    const result = selectVisibleCommunities(
      [row('a', 'Alpha', { icon: 'https://example.test/icon.png' })],
      [],
      false,
    )

    expect(result[0].iconPath).toBe('https://example.test/icon.png')
    expect(result[0].memberCount).toBe(1)
  })

  test('returns an empty list when the member belongs to nothing', () => {
    expect(selectVisibleCommunities([], ['a'], false)).toEqual([])
  })
})
