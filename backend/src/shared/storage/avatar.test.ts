import { describe, expect, it } from 'vitest'
import { AppError } from '../errors/app-error'
import {
  assertValidAvatarSize,
  AVATAR_MAX_BYTES,
  buildAvatarPath,
  isAvatarPathInPrefix,
  personAvatarPrefix,
  userAvatarPrefix,
} from './avatar'

const VALID_UUID = '9b2f6c1e-5a3d-4e7f-8b9c-0d1e2f3a4b5c'

describe('shared avatar storage rules', () => {
  it('builds deterministic prefixes for users and persons', () => {
    expect(userAvatarPrefix('u-1')).toBe('users/u-1')
    expect(personAvatarPrefix('a-1')).toBe('persons/a-1')
  })

  it('builds unique paths with the extension matching the content type', () => {
    expect(buildAvatarPath('users/u-1', 'image/jpeg')).toMatch(/^users\/u-1\/[0-9a-f-]{36}\.jpg$/)
    expect(buildAvatarPath('persons/a-1', 'image/png')).toMatch(
      /^persons\/a-1\/[0-9a-f-]{36}\.png$/,
    )
    expect(buildAvatarPath('persons/a-1', 'image/webp')).toMatch(
      /^persons\/a-1\/[0-9a-f-]{36}\.webp$/,
    )
  })

  it('validates that an avatar path stays directly inside the expected prefix with an allowed extension', () => {
    expect(isAvatarPathInPrefix('users/u-1', `users/u-1/${VALID_UUID}.webp`)).toBe(true)
    expect(isAvatarPathInPrefix('persons/a-1', `persons/a-1/${VALID_UUID}.jpg`)).toBe(true)
    expect(isAvatarPathInPrefix('users/u-1', `users/u-2/${VALID_UUID}.webp`)).toBe(false)
    expect(isAvatarPathInPrefix('users/u-1', `users/u-1/nested/${VALID_UUID}.webp`)).toBe(false)
    expect(isAvatarPathInPrefix('users/u-1', `users/u-1/../u-2/${VALID_UUID}.webp`)).toBe(false)
    expect(isAvatarPathInPrefix('users/u-1', `users/u-1/${VALID_UUID}.gif`)).toBe(false)
    expect(isAvatarPathInPrefix('users/u-1', `users/u-1/not-a-uuid.png`)).toBe(false)
  })

  it('accepts sizes from 1 byte up to 5 MB and rejects out-of-range sizes', () => {
    expect(() => {
      assertValidAvatarSize(1)
    }).not.toThrow()
    expect(() => {
      assertValidAvatarSize(AVATAR_MAX_BYTES)
    }).not.toThrow()
    expect(() => {
      assertValidAvatarSize(0)
    }).toThrow(AppError)
    expect(() => {
      assertValidAvatarSize(AVATAR_MAX_BYTES + 1)
    }).toThrow(AppError)
  })
})
