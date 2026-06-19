import { describe, it, expect } from 'vitest'
import { loginSchema, signupSchema } from '../auth'

describe('loginSchema', () => {
  it('accepts valid credentials', () => {
    const result = loginSchema.safeParse({
      email: 'user@example.com',
      password: 'Password1',
    })
    expect(result.success).toBe(true)
  })

  it('rejects invalid email', () => {
    const result = loginSchema.safeParse({
      email: 'not-an-email',
      password: 'Password1',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.email).toBeDefined()
    }
  })

  it('rejects password shorter than 8 chars', () => {
    const result = loginSchema.safeParse({
      email: 'user@example.com',
      password: 'short',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.password).toBeDefined()
    }
  })

  it('rejects missing fields', () => {
    const result = loginSchema.safeParse({})
    expect(result.success).toBe(false)
  })
})

describe('signupSchema', () => {
  it('accepts valid signup data', () => {
    const result = signupSchema.safeParse({
      full_name: 'Mustang Adeyemi',
      email: 'mustang@example.com',
      password: 'Secure123',
    })
    expect(result.success).toBe(true)
  })

  it('rejects name shorter than 2 chars', () => {
    const result = signupSchema.safeParse({
      full_name: 'A',
      email: 'a@example.com',
      password: 'Secure123',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.full_name).toBeDefined()
    }
  })

  it('rejects password without uppercase', () => {
    const result = signupSchema.safeParse({
      full_name: 'Mustang Adeyemi',
      email: 'mustang@example.com',
      password: 'alllower1',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.password).toBeDefined()
    }
  })

  it('rejects password without a number', () => {
    const result = signupSchema.safeParse({
      full_name: 'Mustang Adeyemi',
      email: 'mustang@example.com',
      password: 'NoNumbers',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.password).toBeDefined()
    }
  })

  it('rejects invalid email in signup', () => {
    const result = signupSchema.safeParse({
      full_name: 'Mustang Adeyemi',
      email: 'bad-email',
      password: 'Secure123',
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.email).toBeDefined()
    }
  })
})
