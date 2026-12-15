import { z } from 'zod'

export const USERNAME_MIN_LENGTH = 3

export const USERNAME_MAX_LENGTH = 30

const ALLOWED_CHARACTERS = /^[a-z0-9._]*$/

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(USERNAME_MIN_LENGTH, `Use at least ${String(USERNAME_MIN_LENGTH)} characters.`)
  .max(USERNAME_MAX_LENGTH, `Use at most ${String(USERNAME_MAX_LENGTH)} characters.`)
  .regex(ALLOWED_CHARACTERS, 'Use only letters, numbers, periods (.) and underscores (_).')
  .refine(
    (value) => !value.startsWith('.') && !value.endsWith('.'),
    'The username cannot start or end with a period.',
  )
  .refine((value) => !value.includes('..'), 'The username cannot have two periods in a row.')
  .meta({
    description: `Unique public handle, like on Instagram. Stored in lowercase; ${String(USERNAME_MIN_LENGTH)} to ${String(USERNAME_MAX_LENGTH)} letters, numbers, periods or underscores, without a period at the start or end or two in a row.`,
    example: 'maria.lopez',
  })
