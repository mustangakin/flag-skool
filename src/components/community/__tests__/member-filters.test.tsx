import { beforeEach, describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'

const push = vi.fn()
let search = ''

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  usePathname: () => '/flag-skool/members',
  useSearchParams: () => new URLSearchParams(search),
}))

import { MemberFilters } from '../member-filters'

const counts = { members: 12, admins: 2, online: 3 }

describe('MemberFilters', () => {
  beforeEach(() => {
    push.mockReset()
    search = ''
  })

  test('stays inside the current community when switching filters', () => {
    render(<MemberFilters counts={counts} />)

    fireEvent.click(screen.getByRole('button', { name: 'Admins 2' }))
    expect(push).toHaveBeenLastCalledWith('/flag-skool/members?filter=admins')

    fireEvent.click(screen.getByRole('button', { name: 'Online 3' }))
    expect(push).toHaveBeenLastCalledWith('/flag-skool/members?filter=online')
  })

  test('"Members" clears the filter but keeps the admin status/sort params', () => {
    search = 'filter=admins&status=canceled&sort=newest'
    render(<MemberFilters counts={counts} />)

    fireEvent.click(screen.getByRole('button', { name: 'Members 12' }))
    expect(push).toHaveBeenLastCalledWith('/flag-skool/members?status=canceled&sort=newest')
  })
})
