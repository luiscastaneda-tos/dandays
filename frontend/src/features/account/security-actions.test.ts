import { beforeEach, describe, expect, it, vi } from 'vitest'
import { accountCopy } from '@/features/account/copy'

const mockGetSessionUser = vi.fn()
const mockVerifySignIn = vi.fn()
const mockVerifySignOut = vi.fn()
const mockUpdateUser = vi.fn()
const mockSignOut = vi.fn()
const mockResetPasswordForEmail = vi.fn()

vi.mock('@/lib/supabase/session', () => ({
  getSessionUser: () => mockGetSessionUser(),
}))

vi.mock('@/lib/supabase/server', () => ({
  createEphemeralSupabaseClient: () => ({
    auth: {
      signInWithPassword: (...args: unknown[]) => mockVerifySignIn(...args),
      signOut: (...args: unknown[]) => mockVerifySignOut(...args),
    },
  }),
  createSupabaseServerClient: () =>
    Promise.resolve({
      auth: {
        updateUser: (...args: unknown[]) => mockUpdateUser(...args),
        signOut: (...args: unknown[]) => mockSignOut(...args),
        resetPasswordForEmail: (...args: unknown[]) => mockResetPasswordForEmail(...args),
      },
    }),
}))

vi.mock('@/lib/env', () => ({
  siteUrl: (path: string) => `https://dandays.test${path}`,
}))

import {
  changePasswordAction,
  sendRecoveryFromSecurityAction,
  signOutOtherSessionsAction,
} from '@/features/account/security-actions'

function makeFormData(entries: Record<string, string>): FormData {
  const formData = new FormData()
  for (const [key, value] of Object.entries(entries)) {
    formData.set(key, value)
  }
  return formData
}

describe('security actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetSessionUser.mockResolvedValue({
      id: 'user-1',
      email: 'ana@correo.com',
      displayName: 'Ana Ruiz',
    })
    mockVerifySignIn.mockResolvedValue({ error: null })
    mockVerifySignOut.mockResolvedValue({ error: null })
    mockUpdateUser.mockResolvedValue({ error: null })
    mockSignOut.mockResolvedValue({ error: null })
    mockResetPasswordForEmail.mockResolvedValue({ error: null })
  })

  it('verifies current password with session email on ephemeral client, updates password and signs out others', async () => {
    const result = await changePasswordAction(
      makeFormData({
        currentPassword: 'OldPassword1',
        password: 'NewPassword2',
        confirmation: 'NewPassword2',
      }),
    )

    expect(result).toEqual({ ok: true, data: null })
    expect(mockVerifySignIn).toHaveBeenCalledWith({
      email: 'ana@correo.com',
      password: 'OldPassword1',
    })
    expect(mockUpdateUser).toHaveBeenCalledWith({ password: 'NewPassword2' })
    expect(mockSignOut).toHaveBeenCalledWith({ scope: 'others' })
  })

  it('maps invalid current password to a field error on currentPassword', async () => {
    mockVerifySignIn.mockResolvedValue({
      error: { code: 'invalid_credentials', status: 400 },
    })

    const result = await changePasswordAction(
      makeFormData({
        currentPassword: 'WrongPassword1',
        password: 'NewPassword2',
        confirmation: 'NewPassword2',
      }),
    )

    expect(result).toEqual({
      ok: false,
      error: {
        message: expect.any(String),
        fieldErrors: {
          currentPassword: [accountCopy.security.password.errors.currentIncorrect],
        },
      },
    })
    expect(mockUpdateUser).not.toHaveBeenCalled()
  })

  it('rejects reusing the same password and cleans up the ephemeral verification session', async () => {
    const result = await changePasswordAction(
      makeFormData({
        currentPassword: 'SamePassword1',
        password: 'SamePassword1',
        confirmation: 'SamePassword1',
      }),
    )

    expect(result).toEqual({
      ok: false,
      error: {
        message: expect.any(String),
        fieldErrors: {
          password: [accountCopy.security.password.errors.samePassword],
        },
      },
    })
    expect(mockVerifySignOut).toHaveBeenCalledWith({ scope: 'local' })
    expect(mockUpdateUser).not.toHaveBeenCalled()
  })

  it('maps same_password and weak_password from Supabase to the new password field', async () => {
    mockUpdateUser.mockResolvedValueOnce({ error: { code: 'same_password', status: 422 } })

    const same = await changePasswordAction(
      makeFormData({
        currentPassword: 'OldPassword1',
        password: 'NewPassword2',
        confirmation: 'NewPassword2',
      }),
    )
    expect(same.ok).toBe(false)
    if (!same.ok) {
      expect(same.error.fieldErrors?.password).toEqual([
        accountCopy.security.password.errors.samePassword,
      ])
    }

    mockUpdateUser.mockResolvedValueOnce({ error: { code: 'weak_password', status: 422 } })
    const weak = await changePasswordAction(
      makeFormData({
        currentPassword: 'OldPassword1',
        password: 'NewPassword2',
        confirmation: 'NewPassword2',
      }),
    )
    expect(weak.ok).toBe(false)
    if (!weak.ok) {
      expect(weak.error.fieldErrors?.password).toEqual([
        accountCopy.security.password.errors.weakPassword,
      ])
    }
  })

  it('sends recovery email to session email without requiring redirect to guest-only route', async () => {
    const result = await sendRecoveryFromSecurityAction()

    expect(result).toEqual({ ok: true, data: { email: 'ana@correo.com' } })
    expect(mockResetPasswordForEmail).toHaveBeenCalledWith('ana@correo.com', {
      redirectTo: 'https://dandays.test/auth/confirm?next=%2Fnueva-contrasena',
    })
  })

  it('signs out other sessions and surfaces errors cleanly', async () => {
    expect(await signOutOtherSessionsAction()).toEqual({ ok: true, data: null })
    expect(mockSignOut).toHaveBeenCalledWith({ scope: 'others' })

    mockSignOut.mockResolvedValueOnce({ error: { message: 'boom' } })
    expect(await signOutOtherSessionsAction()).toEqual({
      ok: false,
      error: { message: accountCopy.security.sessions.closeError },
    })
  })
})
