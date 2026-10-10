import { describe, expect, test, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/actions/comments', () => ({ createComment: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/components/feed/mention-textarea', () => ({
  MentionTextarea: (props: { placeholder?: string }) => <textarea aria-label={props.placeholder} />,
}))
vi.mock('@/components/agent/cohost-visibility', () => ({ CohostVisibility: () => null }))
vi.mock('@/components/settings/avatar-uploader', () => ({
  AvatarUploader: () => <div>avatar-uploader</div>,
}))

import { CommentForm } from '../comment-form'

describe('CommentForm', () => {
  test('shows the normal composer when the author has an avatar', () => {
    render(<CommentForm postId="p1" author={{ name: 'Mustang', avatarUrl: '/avatar.png', level: 1 }} />)

    expect(screen.getByRole('button', { name: 'Comment' })).toBeTruthy()
    expect(screen.queryByText('avatar-uploader')).toBeNull()
  })

  test('gates commenting behind the avatar uploader when the author has no avatar', () => {
    render(<CommentForm postId="p1" author={{ name: 'Mustang', avatarUrl: null, level: 1 }} />)

    expect(screen.getByText('avatar-uploader')).toBeTruthy()
    expect(screen.getByText('Add a profile picture before you comment.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Comment' })).toBeNull()
  })
})
