import { beforeEach, describe, expect, it, vi } from 'vitest'
import { appCopy } from '@/lib/app-copy'
import { routes } from '@/lib/routes'
import { profileCopy } from '@/features/profile/copy'
import { expectRedirect, mockRedirect } from '@/test/next-redirect'

const { apiMock, createApiClientMock, revalidatePathMock } = vi.hoisted(() => {
  const api = {
    GET: vi.fn(),
    POST: vi.fn(),
    PATCH: vi.fn(),
  }
  return {
    apiMock: api,
    createApiClientMock: vi.fn(),
    revalidatePathMock: vi.fn(),
  }
})

vi.mock('next/navigation', () => ({
  redirect: mockRedirect,
}))

vi.mock('next/cache', () => ({
  revalidatePath: revalidatePathMock,
}))

vi.mock('@/lib/api/client', () => ({
  createApiClient: createApiClientMock,
}))

import {
  checkUsernameAvailabilityAction,
  createProfileAction,
  requestAvatarUploadAction,
  updateProfileAction,
} from '@/features/profile/actions'

function formDataFrom(entries: Record<string, string>): FormData {
  const formData = new FormData()
  for (const [key, value] of Object.entries(entries)) {
    formData.set(key, value)
  }
  return formData
}

beforeEach(() => {
  apiMock.GET.mockReset()
  apiMock.POST.mockReset()
  apiMock.PATCH.mockReset()
  revalidatePathMock.mockReset()
  createApiClientMock.mockReset()
  createApiClientMock.mockResolvedValue({ status: 'authenticated', api: apiMock })
})

describe('createProfileAction', () => {
  const validForm = () =>
    formDataFrom({
      username: '  Ana.Ruiz ',
      displayName: ' Ana Ruiz ',
    })

  it('returns fieldErrors without calling the API when FormData is invalid', async () => {
    const result = await createProfileAction(
      null,
      formDataFrom({ username: 'a', displayName: '   ' }),
    )

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.fieldErrors?.username).toEqual([profileCopy.validation.usernameInvalid])
      expect(result.error.fieldErrors?.displayName).toEqual([
        profileCopy.validation.displayNameRequired,
      ])
    }
    expect(createApiClientMock).not.toHaveBeenCalled()
  })

  it('redirects to signout when unauthenticated or when the API returns UNAUTHORIZED', async () => {
    createApiClientMock.mockResolvedValueOnce({ status: 'unauthenticated' })
    await expectRedirect(() => createProfileAction(null, validForm()), routes.authSignOut)

    apiMock.POST.mockResolvedValueOnce({
      data: undefined,
      error: { error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } },
      response: { status: 401 },
    })
    await expectRedirect(() => createProfileAction(null, validForm()), routes.authSignOut)
  })

  it('redirects home when ALREADY_ONBOARDED or when profile creation succeeds', async () => {
    apiMock.POST.mockResolvedValueOnce({
      data: undefined,
      error: { error: { code: 'ALREADY_ONBOARDED', message: 'Profile already exists.' } },
      response: { status: 409 },
    })
    await expectRedirect(() => createProfileAction(null, validForm()), routes.home)

    apiMock.POST.mockResolvedValueOnce({
      data: { id: 'u-1', username: 'ana.ruiz', displayName: 'Ana Ruiz' },
      error: undefined,
      response: { status: 201 },
    })
    await expectRedirect(() => createProfileAction(null, validForm()), routes.home)
    expect(apiMock.POST).toHaveBeenLastCalledWith('/api/v1/me', {
      body: { username: 'ana.ruiz', displayName: 'Ana Ruiz', avatarPath: null },
    })
  })

  it('maps USERNAME_TAKEN, VALIDATION_ERROR fields, and unexpected failures', async () => {
    apiMock.POST.mockResolvedValueOnce({
      data: undefined,
      error: { error: { code: 'USERNAME_TAKEN', message: 'Username taken.' } },
      response: { status: 409 },
    })
    expect(await createProfileAction(null, validForm())).toEqual({
      ok: false,
      error: {
        message: appCopy.validation.checkFields,
        fieldErrors: { username: [profileCopy.validation.usernameTaken] },
      },
    })

    apiMock.POST.mockResolvedValueOnce({
      data: undefined,
      error: {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed.',
          details: { fields: [{ field: 'body.avatarPath', message: 'invalid' }] },
        },
      },
      response: { status: 400 },
    })
    expect(await createProfileAction(null, validForm())).toEqual({
      ok: false,
      error: {
        message: appCopy.validation.checkFields,
        fieldErrors: { avatar: [profileCopy.validation.avatarInvalid] },
      },
    })

    apiMock.POST.mockRejectedValueOnce(new Error('network'))
    expect(await createProfileAction(null, validForm())).toEqual({
      ok: false,
      error: { message: appCopy.errors.unexpected },
    })
  })
})

describe('updateProfileAction', () => {
  it('updates displayName, revalidates layout, and handles USERNAME_TAKEN and network errors', async () => {
    const updatedProfile = {
      id: 'u-1',
      username: 'ana.ruiz',
      displayName: 'Ana Ruiz Morales',
      avatarUrl: null,
      createdAt: '2025-03-04T18:20:00.000Z',
      account: {
        id: 'acc-1',
        name: 'Ana Ruiz',
        plan: { key: 'free', name: 'Free' },
        storage: { usedBytes: 0, limitBytes: 1073741824 },
      },
    }
    apiMock.PATCH.mockResolvedValueOnce({
      data: updatedProfile,
      error: undefined,
      response: { status: 200 },
    })

    const okResult = await updateProfileAction({ displayName: ' Ana Ruiz Morales ' })
    expect(okResult).toEqual({ ok: true, data: updatedProfile })
    expect(apiMock.PATCH).toHaveBeenCalledWith('/api/v1/me', {
      body: { displayName: 'Ana Ruiz Morales' },
    })
    expect(revalidatePathMock).toHaveBeenCalledWith('/', 'layout')

    apiMock.PATCH.mockResolvedValueOnce({
      data: undefined,
      error: { error: { code: 'USERNAME_TAKEN', message: 'Username taken.' } },
      response: { status: 409 },
    })
    expect(await updateProfileAction({ username: 'ana.ocupada' })).toEqual({
      ok: false,
      error: {
        message: appCopy.validation.checkFields,
        fieldErrors: { username: [profileCopy.validation.usernameTaken] },
      },
    })

    apiMock.PATCH.mockRejectedValueOnce(new Error('offline'))
    expect(await updateProfileAction({ displayName: 'Ana Ruiz' })).toEqual({
      ok: false,
      error: { message: profileCopy.edit.saveError },
    })
  })

  it('rejects empty payloads without calling the API', async () => {
    const result = await updateProfileAction({})
    expect(result.ok).toBe(false)
    expect(createApiClientMock).not.toHaveBeenCalled()
  })
})

describe('checkUsernameAvailabilityAction', () => {
  it('returns null without calling the API for invalid usernames or missing session', async () => {
    expect(await checkUsernameAvailabilityAction('a')).toBeNull()
    expect(createApiClientMock).not.toHaveBeenCalled()

    createApiClientMock.mockResolvedValueOnce({ status: 'unauthenticated' })
    expect(await checkUsernameAvailabilityAction('ana.ruiz')).toBeNull()
  })

  it('returns availability with suggestions and degrades API failures to null', async () => {
    apiMock.GET.mockResolvedValueOnce({ data: { available: true, suggestions: [] } })
    expect(await checkUsernameAvailabilityAction('  Ana.Ruiz ')).toEqual({
      available: true,
      suggestions: [],
    })
    expect(apiMock.GET).toHaveBeenCalledWith('/api/v1/usernames/{username}/availability', {
      params: { path: { username: 'ana.ruiz' } },
    })

    apiMock.GET.mockResolvedValueOnce({
      data: { available: false, suggestions: ['ana.ruiz.m', 'ana.ruiz_'] },
    })
    expect(await checkUsernameAvailabilityAction('ana.ruiz')).toEqual({
      available: false,
      suggestions: ['ana.ruiz.m', 'ana.ruiz_'],
    })

    apiMock.GET.mockRejectedValueOnce(new Error('offline'))
    expect(await checkUsernameAvailabilityAction('ana.ruiz')).toBeNull()
  })
})

describe('requestAvatarUploadAction', () => {
  it('validates input before calling the API', async () => {
    const result = await requestAvatarUploadAction({ contentType: 'image/gif', sizeBytes: 100 })

    expect(result).toEqual({
      ok: false,
      error: {
        message: appCopy.validation.checkFields,
        fieldErrors: { avatar: [profileCopy.validation.avatarType] },
      },
    })
    expect(createApiClientMock).not.toHaveBeenCalled()
  })

  it('redirects to signout on missing session or 401 and returns ticket on success', async () => {
    createApiClientMock.mockResolvedValueOnce({ status: 'unauthenticated' })
    await expectRedirect(
      () => requestAvatarUploadAction({ contentType: 'image/webp', sizeBytes: 1024 }),
      routes.authSignOut,
    )

    apiMock.POST.mockResolvedValueOnce({
      data: undefined,
      error: { error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } },
      response: { status: 401 },
    })
    await expectRedirect(
      () => requestAvatarUploadAction({ contentType: 'image/webp', sizeBytes: 1024 }),
      routes.authSignOut,
    )

    apiMock.POST.mockResolvedValueOnce({
      data: { path: 'users/u-1/abc.webp', token: 'tok-1', uploadUrl: 'https://upload.test' },
      error: undefined,
      response: { status: 201 },
    })
    expect(await requestAvatarUploadAction({ contentType: 'image/webp', sizeBytes: 1024 })).toEqual(
      {
        ok: true,
        data: { path: 'users/u-1/abc.webp', token: 'tok-1' },
      },
    )
  })

  it('returns uploadFailed when the API rejects or fails with 5xx', async () => {
    apiMock.POST.mockResolvedValueOnce({
      data: undefined,
      error: { error: { code: 'INTERNAL_ERROR' } },
      response: { status: 500 },
    })
    expect(await requestAvatarUploadAction({ contentType: 'image/png', sizeBytes: 512 })).toEqual({
      ok: false,
      error: { message: profileCopy.errors.uploadFailed },
    })

    apiMock.POST.mockRejectedValueOnce(new Error('timeout'))
    expect(await requestAvatarUploadAction({ contentType: 'image/png', sizeBytes: 512 })).toEqual({
      ok: false,
      error: { message: profileCopy.errors.uploadFailed },
    })
  })
})
