import { describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'

vi.mock('@/actions/auth', () => ({ logout: vi.fn() }))

const { AccountMenu } = await import('../account-menu')

function openMenu() {
  fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
}

describe('AccountMenu', () => {
  test('Profile opens the member’s own profile by handle', () => {
    render(<AccountMenu user={{ id: 'u-1', name: 'Mustang', handle: 'mustang', avatarUrl: null, level: 3 }} />)
    openMenu()

    expect(screen.getByRole('link', { name: 'Profile' }).getAttribute('href')).toBe('/u/mustang')
    expect(screen.getByRole('link', { name: 'Settings' }).getAttribute('href')).toBe('/settings/profile')
  })

  test('Profile still works for a member without a handle yet', () => {
    render(<AccountMenu user={{ id: 'u-1', name: 'New member', handle: null, avatarUrl: null, level: 1 }} />)
    openMenu()

    expect(screen.getByRole('link', { name: 'Profile' }).getAttribute('href')).toBe('/u/u-1')
  })
})
