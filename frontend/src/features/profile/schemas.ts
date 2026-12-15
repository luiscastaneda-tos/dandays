import { z } from 'zod'
import { createAvatarUploadSchema } from '@/lib/avatar-upload'
import { profileCopy } from '@/features/profile/copy'

const { validation } = profileCopy

const USERNAME_PATTERN = /^(?!\.)(?!.*\.\.)(?!.*\.$)[a-z0-9._]{3,30}$/
const USERNAME_ALLOWED_CHARS = /^[a-z0-9._]+$/

export const DISPLAY_NAME_MAX_LENGTH = 50

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '')
}

export function isValidUsername(normalized: string): boolean {
  return USERNAME_PATTERN.test(normalized)
}

export function usernameValidationMessage(normalized: string): string | null {
  if (normalized === '') {
    return null
  }
  if (normalized.includes('..')) {
    return validation.usernameConsecutiveDots
  }
  if (normalized.startsWith('.') || normalized.endsWith('.')) {
    return validation.usernameEdgeDot
  }
  if (!USERNAME_ALLOWED_CHARS.test(normalized)) {
    return validation.usernameChars
  }
  if (normalized.length < 3 || normalized.length > 30) {
    return validation.usernameLength
  }
  return null
}

export const usernameSchema = z
  .string({ error: validation.usernameInvalid })
  .transform(normalizeUsername)
  .refine(isValidUsername, { error: validation.usernameInvalid })

export const displayNameSchema = z
  .string({ error: validation.displayNameRequired })
  .trim()
  .min(1, { error: validation.displayNameRequired })
  .max(DISPLAY_NAME_MAX_LENGTH, { error: validation.displayNameTooLong })

export const createProfileSchema = z.object({
  username: usernameSchema,
  displayName: displayNameSchema,
  avatarPath: z.string().min(1).optional(),
})

export const updateProfileSchema = z
  .object({
    displayName: displayNameSchema.optional(),
    username: usernameSchema.optional(),
    avatarPath: z.string().min(1).nullable().optional(),
  })
  .refine(
    (body) =>
      body.displayName !== undefined ||
      body.username !== undefined ||
      body.avatarPath !== undefined,
    { error: validation.displayNameRequired },
  )

export const avatarUploadSchema = createAvatarUploadSchema({
  type: validation.avatarType,
  size: validation.avatarSize,
  invalid: validation.avatarInvalid,
})
