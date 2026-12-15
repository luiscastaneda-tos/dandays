import { z } from 'zod'
import { authCopy } from '@/features/auth/copy'

const { validation } = authCopy

export type PasswordRuleId = 'length' | 'lettersAndNumbers' | 'uppercase'

const LETTER = /\p{L}/u
const DIGIT = /\d/
const UPPERCASE = /\p{Lu}/u

export const passwordRules: readonly { id: PasswordRuleId; test: (value: string) => boolean }[] = [
  { id: 'length', test: (value) => value.length >= 8 },
  { id: 'lettersAndNumbers', test: (value) => LETTER.test(value) && DIGIT.test(value) },
  { id: 'uppercase', test: (value) => UPPERCASE.test(value) },
]

export function meetsPasswordRules(value: string): boolean {
  return passwordRules.every((rule) => rule.test(value))
}

const emailSchema = z
  .string({ error: validation.emailInvalid })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: validation.emailInvalid }))

const newPasswordSchema = z
  .string({ error: validation.passwordRules })
  .max(72, { error: validation.passwordTooLong })
  .refine(meetsPasswordRules, { error: validation.passwordRules })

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
