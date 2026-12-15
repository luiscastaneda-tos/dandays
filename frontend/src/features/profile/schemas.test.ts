import { describe, expect, it } from 'vitest'
import { AVATAR_MAX_BYTES } from '@/lib/avatar-upload'
import { profileCopy } from '@/features/profile/copy'
import {
  avatarUploadSchema,
  createProfileSchema,
  isValidUsername,
  normalizeUsername,
  usernameSchema,
} from '@/features/profile/schemas'

describe('profile schemas', () => {
  it('normalizes and validates usernames', () => {
    expect(normalizeUsername('  Ana.Ruiz_95  ')).toBe('ana.ruiz_95')
    expect(isValidUsername('ana.ruiz_95')).toBe(true)
    expect(isValidUsername('a'.repeat(30))).toBe(true)
    expect(isValidUsername('ab')).toBe(false)
    expect(isValidUsername('a'.repeat(31))).toBe(false)
    expect(isValidUsername('.ana')).toBe(false)
    expect(isValidUsername('ana.')).toBe(false)
    expect(isValidUsername('ana..ruiz')).toBe(false)
    expect(isValidUsername('ana-ruiz')).toBe(false)
    expect(isValidUsername('aná')).toBe(false)

    const parsed = usernameSchema.safeParse('  Ana.Ruiz  ')
    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data).toBe('ana.ruiz')
    }
  })

  it('validates createProfileSchema displayName and optional avatarPath', () => {
    const valid = createProfileSchema.safeParse({
      username: 'Ana.Ruiz',
      displayName: '  Ana Ruiz  ',
    })
    expect(valid.success).toBe(true)
    if (valid.success) {
      expect(valid.data).toEqual({
        username: 'ana.ruiz',
        displayName: 'Ana Ruiz',
        avatarPath: undefined,
      })
    }

    const emptyName = createProfileSchema.safeParse({
      username: 'ana.ruiz',
      displayName: '   ',
    })
    expect(emptyName.success).toBe(false)
    if (!emptyName.success) {
      expect(emptyName.error.issues[0]?.message).toBe(profileCopy.validation.displayNameRequired)
    }

    const longName = createProfileSchema.safeParse({
      username: 'ana.ruiz',
      displayName: 'a'.repeat(51),
    })
    expect(longName.success).toBe(false)
    if (!longName.success) {
      expect(longName.error.issues[0]?.message).toBe(profileCopy.validation.displayNameTooLong)
    }
  })

  it('validates avatarUploadSchema against allowed MIME types and 5 MB limit', () => {
    expect(
      avatarUploadSchema.safeParse({ contentType: 'image/jpeg', sizeBytes: AVATAR_MAX_BYTES })
        .success,
    ).toBe(true)
    expect(avatarUploadSchema.safeParse({ contentType: 'image/png', sizeBytes: 1 }).success).toBe(
      true,
    )

    const badMime = avatarUploadSchema.safeParse({ contentType: 'image/svg+xml', sizeBytes: 100 })
    expect(badMime.success).toBe(false)
    if (!badMime.success) {
      expect(badMime.error.issues[0]?.message).toBe(profileCopy.validation.avatarType)
    }

    const tooLarge = avatarUploadSchema.safeParse({
      contentType: 'image/webp',
      sizeBytes: AVATAR_MAX_BYTES + 1,
    })
    expect(tooLarge.success).toBe(false)
    if (!tooLarge.success) {
      expect(tooLarge.error.issues[0]?.message).toBe(profileCopy.validation.avatarSize)
    }

    const zeroBytes = avatarUploadSchema.safeParse({ contentType: 'image/webp', sizeBytes: 0 })
    expect(zeroBytes.success).toBe(false)
    if (!zeroBytes.success) {
      expect(zeroBytes.error.issues[0]?.message).toBe(profileCopy.validation.avatarInvalid)
    }
  })
})
