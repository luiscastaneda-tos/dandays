import { describe, expect, it } from 'vitest'
import { applyViewerAvatarOnly, applyViewerOverride } from './viewer-identity-resolver'

describe('viewer identity overrides', () => {
  const publicUser = { displayName: 'Ana Ruiz', avatarPath: 'users/u-1/public.webp' }

  it('returns public identity when no override exists', () => {
    expect(applyViewerOverride(publicUser, undefined)).toEqual(publicUser)
    expect(applyViewerAvatarOnly(publicUser, undefined)).toEqual(publicUser)
  })

  it('prefers custom nickname and custom avatar when provided, falling back field by field', () => {
    expect(
      applyViewerOverride(publicUser, {
        nickname: 'Ana de la prepa',
        avatarPath: 'persons/acc-1/custom.webp',
      }),
    ).toEqual({
      displayName: 'Ana de la prepa',
      avatarPath: 'persons/acc-1/custom.webp',
    })

    expect(
      applyViewerOverride(publicUser, {
        nickname: 'Ana de la prepa',
        avatarPath: null,
      }),
    ).toEqual({
      displayName: 'Ana de la prepa',
      avatarPath: 'users/u-1/public.webp',
    })

    expect(
      applyViewerOverride(publicUser, {
        nickname: null,
        avatarPath: 'persons/acc-1/custom.webp',
      }),
    ).toEqual({
      displayName: 'Ana Ruiz',
      avatarPath: 'persons/acc-1/custom.webp',
    })
  })

  it('keeps public displayName while overriding avatar in applyViewerAvatarOnly', () => {
    expect(
      applyViewerAvatarOnly(publicUser, {
        nickname: 'Mamá',
        avatarPath: 'persons/acc-1/mama.webp',
      }),
    ).toEqual({
      displayName: 'Ana Ruiz',
      avatarPath: 'persons/acc-1/mama.webp',
    })
  })
})
