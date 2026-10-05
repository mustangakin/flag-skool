import { describe, expect, test } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { Community } from '@prisma/client'
import { CommunityInfoCard } from '../community-info-card'

const stats = { memberCount: 8, onlineCount: 1, adminCount: 1 }

function community(links: unknown): Community {
  return {
    name: 'Flag Hub',
    slug: 'flag-skool',
    description: 'Learn to build.',
    cover_image_path: null,
    links,
  } as unknown as Community
}

describe('CommunityInfoCard links', () => {
  test('opens classroom links in the same tab under the community slug', () => {
    render(
      <CommunityInfoCard
        community={community([{ emoji: '📣', label: 'Start Here', url: '/classroom/intro/l1' }])}
        stats={stats}
        isAdmin={false}
      />,
    )
    const link = screen.getByRole('link', { name: /Start Here/ })
    expect(link.getAttribute('href')).toBe('/flag-skool/classroom/intro/l1')
    expect(link.getAttribute('target')).toBeNull()
  })

  test('opens web links in a new tab', () => {
    render(
      <CommunityInfoCard
        community={community([{ label: 'Website', url: 'https://flagskool.com' }])}
        stats={stats}
        isAdmin={false}
      />,
    )
    const link = screen.getByRole('link', { name: /Website/ })
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
  })

  test('drops unsafe links', () => {
    render(
      <CommunityInfoCard community={community([{ label: 'Evil', url: 'javascript:alert(1)' }])} stats={stats} isAdmin={false} />,
    )
    expect(screen.queryByRole('link', { name: /Evil/ })).toBeNull()
  })

  test('prompts admins to add links when there are none', () => {
    render(<CommunityInfoCard community={community(null)} stats={stats} isAdmin />)
    expect(screen.getByRole('link', { name: /Add links/ }).getAttribute('href')).toBe('?settings=general')
  })
})
