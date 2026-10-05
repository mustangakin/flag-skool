import { describe, expect, test, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { ConfirmDialog } from '../confirm-dialog'

describe('ConfirmDialog', () => {
  test('confirms straight away when no text is required', () => {
    const onConfirm = vi.fn()
    render(<ConfirmDialog open onClose={vi.fn()} onConfirm={onConfirm} title="Delete this post?" />)
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onConfirm).toHaveBeenCalledOnce()
  })

  test('keeps the button disabled until the confirm word is typed', () => {
    const onConfirm = vi.fn()
    render(
      <ConfirmDialog
        open
        onClose={vi.fn()}
        onConfirm={onConfirm}
        title="Delete your account?"
        confirmLabel="Delete account"
        requireText="DELETE"
      />,
    )
    const button = screen.getByRole('button', { name: 'Delete account' }) as HTMLButtonElement
    expect(button.disabled).toBe(true)

    fireEvent.change(screen.getByLabelText(/to confirm/), { target: { value: 'DELETE' } })
    expect(button.disabled).toBe(false)
    fireEvent.click(button)
    expect(onConfirm).toHaveBeenCalledWith('DELETE')
  })

  test('shows the action error', () => {
    render(<ConfirmDialog open onClose={vi.fn()} onConfirm={vi.fn()} title="Delete?" error="Not allowed." />)
    expect(screen.getByRole('alert').textContent).toContain('Not allowed.')
  })
})
