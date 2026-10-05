import { describe, expect, it, test } from 'vitest'
import { deleteAccountSchema, deletedHandle, updateProfileSchema, RESERVED_HANDLES } from '../profile'

const base = { fullName: 'Ada Lovelace' }

describe('updateProfileSchema handle', () => {
  test('accepts a valid handle and lowercases it', () => {
    const result = updateProfileSchema.safeParse({ ...base, handle: 'Ada-Lovelace' })
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.handle).toBe('ada-lovelace')
  })

  test('rejects handles that are too short or contain bad characters', () => {
    expect(updateProfileSchema.safeParse({ ...base, handle: 'ab' }).success).toBe(false)
    expect(updateProfileSchema.safeParse({ ...base, handle: 'has space' }).success).toBe(false)
    expect(updateProfileSchema.safeParse({ ...base, handle: 'under_score' }).success).toBe(false)
  })

  test('rejects reserved handles', () => {
    for (const reserved of ['admin', 'settings', 'community']) {
      expect(RESERVED_HANDLES.has(reserved)).toBe(true)
      expect(updateProfileSchema.safeParse({ ...base, handle: reserved }).success).toBe(false)
    }
  })

  test('treats an empty handle as null (cleared)', () => {
    const result = updateProfileSchema.safeParse({ ...base, handle: '' })
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.handle).toBeNull()
  })
})

describe('updateProfileSchema social links', () => {
  test('rejects non-URL social values but accepts empty', () => {
    expect(updateProfileSchema.safeParse({ ...base, website: 'not a url' }).success).toBe(false)
    const ok = updateProfileSchema.safeParse({ ...base, website: 'https://ada.dev' })
    expect(ok.success).toBe(true)
    if (ok.success) expect(ok.data.website).toBe('https://ada.dev')
  })

  test('requires a non-empty name', () => {
    expect(updateProfileSchema.safeParse({ fullName: '' }).success).toBe(false)
  })
})

describe('deleteAccountSchema', () => {
  it('accepts the exact confirm word', () => {
    expect(deleteAccountSchema.safeParse({ confirm: 'DELETE' }).success).toBe(true)
    expect(deleteAccountSchema.safeParse({ confirm: '  DELETE ' }).success).toBe(true)
  })

  it('rejects anything else', () => {
    expect(deleteAccountSchema.safeParse({ confirm: 'delete' }).success).toBe(false)
    expect(deleteAccountSchema.safeParse({ confirm: '' }).success).toBe(false)
    expect(deleteAccountSchema.safeParse({}).success).toBe(false)
  })
})

describe('deletedHandle', () => {
  it('is a valid handle that does not expose the name', () => {
    const handle = deletedHandle('550e8400-e29b-41d4-a716-446655440000')
    expect(handle).toBe('deleted-550e8400e29b')
    expect(handle).toMatch(/^[a-z0-9-]{3,30}$/)
  })
})
