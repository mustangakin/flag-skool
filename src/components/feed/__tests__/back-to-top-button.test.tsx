import { afterEach, describe, expect, test, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { BackToTopButton } from '../back-to-top-button'

function setScrollY(value: number) {
  Object.defineProperty(window, 'scrollY', { value, writable: true, configurable: true })
}

describe('BackToTopButton', () => {
  afterEach(() => {
    setScrollY(0)
  })

  test('is hidden while near the top of the page', () => {
    render(<BackToTopButton />)
    expect(screen.queryByRole('button', { name: 'Back to top' })).toBeNull()
  })

  test('appears after scrolling past the threshold and scrolls to top on click', () => {
    render(<BackToTopButton />)
    setScrollY(600)
    fireEvent.scroll(window)

    const button = screen.getByRole('button', { name: 'Back to top' })
    expect(button).toBeTruthy()

    const scrollTo = vi.fn()
    window.scrollTo = scrollTo
    fireEvent.click(button)
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
  })

  test('hides again once scrolled back up', () => {
    render(<BackToTopButton />)
    setScrollY(600)
    fireEvent.scroll(window)
    expect(screen.getByRole('button', { name: 'Back to top' })).toBeTruthy()

    setScrollY(0)
    fireEvent.scroll(window)
    expect(screen.queryByRole('button', { name: 'Back to top' })).toBeNull()
  })
})
