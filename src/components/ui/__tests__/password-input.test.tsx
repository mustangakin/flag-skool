import { describe, expect, test } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { PasswordInput } from '../password-input'

describe('PasswordInput', () => {
  test('hides the password until the toggle is pressed, then hides it again', () => {
    render(<PasswordInput label="Password" name="password" />)
    const input = screen.getByLabelText('Password') as HTMLInputElement
    expect(input.type).toBe('password')

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
    expect(input.type).toBe('text')

    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }))
    expect(input.type).toBe('password')
  })

  test('the toggle never submits the surrounding form', () => {
    render(<PasswordInput label="Password" name="password" />)
    expect(screen.getByRole('button', { name: 'Show password' }).getAttribute('type')).toBe('button')
  })
})
