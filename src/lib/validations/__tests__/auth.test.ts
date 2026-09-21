import { describe, it, expect } from 'vitest'
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
} from '../auth'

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

describe('changePasswordSchema', () => {
  const valid = { current_password: 'OldPass1', password: 'NewPass12', confirm_password: 'NewPass12' }

  it('accepts a new password that matches its confirmation', () => {
    expect(changePasswordSchema.safeParse(valid).success).toBe(true)
  })

  it('rejects a missing current password', () => {
    const result = changePasswordSchema.safeParse({ ...valid, current_password: '' })
    expect(result.success).toBe(false)
    if (!result.success) expect(result.error.flatten().fieldErrors.current_password).toBeDefined()
  })

  it('rejects a confirmation that does not match', () => {
    const result = changePasswordSchema.safeParse({ ...valid, confirm_password: 'NewPass13' })
    expect(result.success).toBe(false)
    if (!result.success) expect(result.error.flatten().fieldErrors.confirm_password).toEqual(['Passwords do not match'])
  })

  it('rejects reusing the current password', () => {
    const result = changePasswordSchema.safeParse({ current_password: 'SamePass1', password: 'SamePass1', confirm_password: 'SamePass1' })
    expect(result.success).toBe(false)
    if (!result.success) expect(result.error.flatten().fieldErrors.password).toBeDefined()
  })

  it('applies the signup strength rules to the new password', () => {
    const result = changePasswordSchema.safeParse({ ...valid, password: 'weakpass', confirm_password: 'weakpass' })
    expect(result.success).toBe(false)
  })
})

describe('forgotPasswordSchema', () => {
  it('accepts an email and rejects anything else', () => {
    expect(forgotPasswordSchema.safeParse({ email: 'a@b.co' }).success).toBe(true)
    expect(forgotPasswordSchema.safeParse({ email: 'nope' }).success).toBe(false)
  })
})

describe('resetPasswordSchema', () => {
  it('accepts a strong matching password', () => {
    expect(resetPasswordSchema.safeParse({ password: 'Fresh123', confirm_password: 'Fresh123' }).success).toBe(true)
  })

  it('rejects a mismatch', () => {
    expect(resetPasswordSchema.safeParse({ password: 'Fresh123', confirm_password: 'Fresh124' }).success).toBe(false)
  })

  it('rejects a password over 72 characters', () => {
    const long = `A1${'a'.repeat(71)}`
    expect(resetPasswordSchema.safeParse({ password: long, confirm_password: long }).success).toBe(false)
  })
})
