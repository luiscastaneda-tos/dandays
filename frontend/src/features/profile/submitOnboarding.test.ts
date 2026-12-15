import { beforeEach, describe, expect, it, vi } from 'vitest'
import { failure, success } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { AVATAR_BUCKET } from '@/lib/avatar-upload'
import { profileCopy } from '@/features/profile/copy'

const { createProfileActionMock, requestAvatarUploadActionMock, uploadFileToSignedUrlMock } =
  vi.hoisted(() => ({
    createProfileActionMock: vi.fn(),
    requestAvatarUploadActionMock: vi.fn(),
    uploadFileToSignedUrlMock: vi.fn(),
  }))

vi.mock('@/features/profile/actions', () => ({
  createProfileAction: createProfileActionMock,
  requestAvatarUploadAction: requestAvatarUploadActionMock,
}))

vi.mock('@/lib/supabase/storage', () => ({
  uploadFileToSignedUrl: uploadFileToSignedUrlMock,
}))

import { submitOnboarding } from '@/features/profile/submitOnboarding'

function onboardingForm(values: {
  username: string
  displayName: string
  avatar?: File
}): FormData {
  const formData = new FormData()
  formData.set('username', values.username)
  formData.set('displayName', values.displayName)
  if (values.avatar !== undefined) {
    formData.set('avatar', values.avatar)
  }
  return formData
}

beforeEach(() => {
  createProfileActionMock.mockReset()
  requestAvatarUploadActionMock.mockReset()
  uploadFileToSignedUrlMock.mockReset()
})

describe('submitOnboarding', () => {
  it('validates profile fields before uploading any avatar so no orphan files are created', async () => {
    const file = new File(['img'], 'foto.png', { type: 'image/png' })

    const result = await submitOnboarding(
      null,
      onboardingForm({ username: 'x', displayName: 'Ana Ruiz', avatar: file }),
    )

    expect(result.ok).toBe(false)
    expect(requestAvatarUploadActionMock).not.toHaveBeenCalled()
    expect(uploadFileToSignedUrlMock).not.toHaveBeenCalled()
    expect(createProfileActionMock).not.toHaveBeenCalled()
  })

  it('submits profile directly without uploading when no avatar file is chosen', async () => {
    createProfileActionMock.mockResolvedValue(success(null))
    const emptyBrowserFile = new File([], '', { type: 'application/octet-stream' })

    const result = await submitOnboarding(
      null,
      onboardingForm({ username: 'ana.ruiz', displayName: 'Ana Ruiz', avatar: emptyBrowserFile }),
    )

    expect(result).toEqual(success(null))
    expect(requestAvatarUploadActionMock).not.toHaveBeenCalled()
    const passedForm = createProfileActionMock.mock.calls[0]?.[1] as FormData
    expect(passedForm.get('avatarPath')).toBeNull()
  })

  it('rejects a named 0-byte file before requesting a ticket', async () => {
    const emptyNamedFile = new File([], 'vacia.png', { type: 'image/png' })

    const result = await submitOnboarding(
      null,
      onboardingForm({ username: 'ana.ruiz', displayName: 'Ana Ruiz', avatar: emptyNamedFile }),
    )

    expect(result).toEqual(
      failure(appCopy.validation.checkFields, { avatar: [profileCopy.validation.avatarInvalid] }),
    )
    expect(requestAvatarUploadActionMock).not.toHaveBeenCalled()
    expect(createProfileActionMock).not.toHaveBeenCalled()
  })

  it('propagates upload failure and does not create the profile', async () => {
    const file = new File(['img'], 'foto.webp', { type: 'image/webp' })
    requestAvatarUploadActionMock.mockResolvedValue(
      success({ path: 'users/u-1/pic.webp', token: 'tok' }),
    )
    uploadFileToSignedUrlMock.mockResolvedValue(false)

    const result = await submitOnboarding(
      null,
      onboardingForm({ username: 'ana.ruiz', displayName: 'Ana Ruiz', avatar: file }),
    )

    expect(result).toEqual(failure(profileCopy.errors.uploadFailed))
    expect(createProfileActionMock).not.toHaveBeenCalled()
  })

  it('uploads the avatar and forwards its avatarPath to createProfileAction', async () => {
    const file = new File(['img'], 'foto.webp', { type: 'image/webp' })
    requestAvatarUploadActionMock.mockResolvedValue(
      success({ path: 'users/u-1/pic.webp', token: 'tok-123' }),
    )
    uploadFileToSignedUrlMock.mockResolvedValue(true)
    createProfileActionMock.mockResolvedValue(success(null))

    const result = await submitOnboarding(
      null,
      onboardingForm({ username: 'ana.ruiz', displayName: 'Ana Ruiz', avatar: file }),
    )

    expect(result).toEqual(success(null))
    expect(uploadFileToSignedUrlMock).toHaveBeenCalledWith(
      AVATAR_BUCKET,
      'users/u-1/pic.webp',
      'tok-123',
      file,
    )
    const passedForm = createProfileActionMock.mock.calls[0]?.[1] as FormData
    expect(passedForm.get('avatarPath')).toBe('users/u-1/pic.webp')
  })
})
