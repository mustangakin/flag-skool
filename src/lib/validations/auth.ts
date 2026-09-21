import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().email({ message: 'Enter a valid email address' }),
  password: z.string().min(8, { message: 'Password must be at least 8 characters' }),
})

/** Rules every newly chosen password must meet (signup, change, reset). */
const newPassword = z
  .string()
  .min(8, { message: 'Password must be at least 8 characters' })
  .max(72, { message: 'Password must be at most 72 characters' })
  .regex(/[A-Z]/, { message: 'Password must contain at least one uppercase letter' })
  .regex(/[0-9]/, { message: 'Password must contain at least one number' })

export const signupSchema = z.object({
  full_name: z
    .string()
    .min(2, { message: 'Name must be at least 2 characters' })
    .max(100, { message: 'Name must be under 100 characters' }),
  email: z.string().email({ message: 'Enter a valid email address' }),
  password: newPassword,
})

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, { message: 'Enter your current password' }),
    password: newPassword,
    confirm_password: z.string(),
  })
  .refine((v) => v.password === v.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  })
  .refine((v) => v.password !== v.current_password, {
    message: 'Choose a password different from your current one',
    path: ['password'],
  })

export const forgotPasswordSchema = z.object({
  email: z.string().email({ message: 'Enter a valid email address' }),
})

export const resetPasswordSchema = z
  .object({
    password: newPassword,
    confirm_password: z.string(),
  })
  .refine((v) => v.password === v.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  })

export type LoginInput = z.infer<typeof loginSchema>
export type SignupInput = z.infer<typeof signupSchema>
