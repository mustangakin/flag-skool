import { describe, it, expect } from 'vitest'
import { progressSchema } from '../progress'

const validInput = {
  lessonId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  progressSeconds: 120,
  completed: false,
}

describe('progressSchema', () => {
  it('accepts valid progress input', () => {
    const result = progressSchema.safeParse(validInput)
    expect(result.success).toBe(true)
  })

  it('accepts zero progress seconds', () => {
    const result = progressSchema.safeParse({ ...validInput, progressSeconds: 0 })
    expect(result.success).toBe(true)
  })

  it('accepts completed: true', () => {
    const result = progressSchema.safeParse({ ...validInput, completed: true })
    expect(result.success).toBe(true)
  })

  it('rejects negative progress seconds', () => {
    const result = progressSchema.safeParse({ ...validInput, progressSeconds: -1 })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.progressSeconds).toBeDefined()
    }
  })

  it('rejects non-integer progress seconds', () => {
    const result = progressSchema.safeParse({ ...validInput, progressSeconds: 1.5 })
    expect(result.success).toBe(false)
  })

  it('rejects non-UUID lessonId', () => {
    const result = progressSchema.safeParse({ ...validInput, lessonId: 'not-a-uuid' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.lessonId).toBeDefined()
    }
  })

  it('rejects empty lessonId', () => {
    const result = progressSchema.safeParse({ ...validInput, lessonId: '' })
    expect(result.success).toBe(false)
  })

  it('rejects missing lessonId', () => {
    const { lessonId: _l, ...rest } = validInput
    const result = progressSchema.safeParse(rest)
    expect(result.success).toBe(false)
  })

  it('rejects missing progressSeconds', () => {
    const { progressSeconds: _p, ...rest } = validInput
    const result = progressSchema.safeParse(rest)
    expect(result.success).toBe(false)
  })

  it('rejects missing completed', () => {
    const { completed: _c, ...rest } = validInput
    const result = progressSchema.safeParse(rest)
    expect(result.success).toBe(false)
  })
})
