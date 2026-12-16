import { z } from 'zod'
import { authCopy } from '@/features/auth/copy'
import { newPasswordSchema } from '@/lib/password-rules'

const { validation } = authCopy

const emailSchema = z
  .string({ error: validation.emailInvalid })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: validation.emailInvalid }))

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ error: validation.passwordRequired })
    .min(1, { error: validation.passwordRequired }),
})

export const signupSchema = z.object({
  name: z
    .string({ error: validation.nameRequired })
    .trim()
    .min(1, { error: validation.nameRequired })
    .max(80, { error: validation.nameTooLong }),
  email: emailSchema,
  password: newPasswordSchema,
  terms: z.literal('on', { error: validation.termsRequired }),
})

export const emailOnlySchema = z.object({
  email: emailSchema,
})

export const newPasswordFormSchema = z
  .object({
    password: newPasswordSchema,
    confirmation: z.string({ error: validation.passwordMismatch }),
  })
  .refine((values) => values.password === values.confirmation, {
    error: validation.passwordMismatch,
    path: ['confirmation'],
  })
