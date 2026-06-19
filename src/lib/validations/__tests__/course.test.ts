import { describe, expect, it } from 'vitest'
import { createCourseSchema, moduleSchema, lessonSchema } from '../course'

describe('createCourseSchema', () => {
  const valid = {
    title: 'Content Creation Masterclass',
    description: 'Everything you need to grow as a content creator in Africa.',
    price_ngn: 15000,
  }

  it('accepts valid input', () => {
    expect(createCourseSchema.safeParse(valid).success).toBe(true)
  })

  it('accepts free course (price = 0)', () => {
    const result = createCourseSchema.safeParse({ ...valid, price_ngn: 0 })
    expect(result.success).toBe(true)
  })

  it('accepts optional category and slug', () => {
    const result = createCourseSchema.safeParse({
      ...valid,
      category: 'Marketing',
      slug: 'content-masterclass',
    })
    expect(result.success).toBe(true)
  })

  it('rejects missing title', () => {
    const result = createCourseSchema.safeParse({ ...valid, title: '' })
    expect(result.success).toBe(false)
  })

  it('rejects title shorter than 5 chars', () => {
    const result = createCourseSchema.safeParse({ ...valid, title: 'Hi' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.title).toBeDefined()
    }
  })

  it('rejects description shorter than 20 chars', () => {
    const result = createCourseSchema.safeParse({ ...valid, description: 'Too short' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.description).toBeDefined()
    }
  })

  it('rejects negative price', () => {
    const result = createCourseSchema.safeParse({ ...valid, price_ngn: -500 })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.price_ngn).toBeDefined()
    }
  })

  it('rejects non-integer price', () => {
    const result = createCourseSchema.safeParse({ ...valid, price_ngn: 15000.50 })
    expect(result.success).toBe(false)
  })

  it('rejects slug with spaces', () => {
    const result = createCourseSchema.safeParse({ ...valid, slug: 'my course slug' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.slug).toBeDefined()
    }
  })

  it('rejects slug with uppercase letters', () => {
    const result = createCourseSchema.safeParse({ ...valid, slug: 'MyCourse' })
    expect(result.success).toBe(false)
  })
})

describe('moduleSchema', () => {
  it('accepts valid title', () => {
    expect(moduleSchema.safeParse({ title: 'Introduction to Content' }).success).toBe(true)
  })

  it('accepts minimum length title (2 chars)', () => {
    expect(moduleSchema.safeParse({ title: 'Go' }).success).toBe(true)
  })

  it('rejects empty title', () => {
    const result = moduleSchema.safeParse({ title: '' })
    expect(result.success).toBe(false)
  })

  it('rejects single character title', () => {
    const result = moduleSchema.safeParse({ title: 'A' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.title).toBeDefined()
    }
  })

  it('rejects title over 100 chars', () => {
    const result = moduleSchema.safeParse({ title: 'A'.repeat(101) })
    expect(result.success).toBe(false)
  })
})

describe('lessonSchema', () => {
  it('accepts valid lesson with title only', () => {
    const result = lessonSchema.safeParse({ title: 'How to film a YouTube video' })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.is_preview).toBe(false)
    }
  })

  it('defaults is_preview to false when omitted', () => {
    const result = lessonSchema.safeParse({ title: 'Getting Started' })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.is_preview).toBe(false)
    }
  })

  it('accepts is_preview = true', () => {
    const result = lessonSchema.safeParse({
      title: 'Course Preview',
      is_preview: true,
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.is_preview).toBe(true)
    }
  })

  it('accepts optional description', () => {
    const result = lessonSchema.safeParse({
      title: 'Equipment Setup',
      description: 'Learn how to set up your camera and lighting.',
    })
    expect(result.success).toBe(true)
  })

  it('rejects title shorter than 2 chars', () => {
    const result = lessonSchema.safeParse({ title: 'A' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.title).toBeDefined()
    }
  })

  it('rejects description over 500 chars', () => {
    const result = lessonSchema.safeParse({
      title: 'Valid title',
      description: 'A'.repeat(501),
    })
    expect(result.success).toBe(false)
  })
})
