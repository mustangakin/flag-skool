import { describe, expect, it } from 'vitest'
import { avatarPathsToRemove } from '../avatar'

describe('avatarPathsToRemove', () => {
  const names = ['avatar-1.webp', 'avatar-2.webp', '.emptyFolderPlaceholder']

  it('keeps the new picture and removes older ones', () => {
    expect(avatarPathsToRemove('u1', names, 'u1/avatar-2.webp')).toEqual(['u1/avatar-1.webp'])
  })

  it('removes every picture when nothing is kept', () => {
    expect(avatarPathsToRemove('u1', names, null)).toEqual(['u1/avatar-1.webp', 'u1/avatar-2.webp'])
  })

  it('ignores Supabase placeholder files', () => {
    expect(avatarPathsToRemove('u1', ['.emptyFolderPlaceholder'], null)).toEqual([])
  })
})
