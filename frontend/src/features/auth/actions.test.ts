import { beforeEach, describe, expect, it, vi } from 'vitest'
import { appCopy } from '@/lib/app-copy'
import { routes } from '@/lib/routes'
import { authCopy } from '@/features/auth/copy'
import { expectRedirect, mockRedirect } from '@/test/next-redirect'

const { supabaseAuth, createSupabaseServerClientMock } = vi.hoisted(() => {
  const auth = {
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    resend: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    getClaims: vi.fn(),
    updateUser: vi.fn(),
    signOut: vi.fn(),
  }
  return {
    supabaseAuth: auth,
    createSupabaseServerClientMock: vi.fn(async () => ({ auth })),
  }
})

vi.mock('next/navigation', () => ({
  redirect: mockRedirect,
}))

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: createSupabaseServerClientMock,
}))

import {
  loginAction,
  requestPasswordResetAction,
  resendConfirmationAction,
  signOutAction,
  signupAction,
  updatePasswordAction,
} from '@/features/auth/actions'

function formDataFrom(entries: Record<string, string>): FormData {
  const formData = new FormData()
  for (const [key, value] of Object.entries(entries)) {
    formData.set(key, value)
  }
  return formData
}

beforeEach(() => {
  createSupabaseServerClientMock.mockClear()
  for (const fn of Object.values(supabaseAuth)) {
    fn.mockReset()
  }
})

describe('loginAction', () => {
  it('returns fieldErrors without calling Supabase when input is invalid', async () => {
    const result = await loginAction(null, formDataFrom({ email: 'mal', password: '' }))

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.fieldErrors?.email).toBeDefined()
      expect(result.error.fieldErrors?.password).toBeDefined()
    }
    expect(supabaseAuth.signInWithPassword).not.toHaveBeenCalled()
  })

  it('returns translated toast error without fieldErrors when Supabase fails', async () => {
    supabaseAuth.signInWithPassword.mockResolvedValue({
      error: { code: 'invalid_credentials' },
    })

    const result = await loginAction(
      null,
      formDataFrom({ email: 'ana@correo.com', password: 'Password1' }),
    )

    expect(result).toEqual({
      ok: false,
      error: { message: authCopy.errors.invalidCredentials },
    })
  })

  it('normalizes email and redirects home on success', async () => {
    supabaseAuth.signInWithPassword.mockResolvedValue({ error: null })

    await expectRedirect(
      () => loginAction(null, formDataFrom({ email: '  ANA@Correo.com ', password: 'Password1' })),
      routes.home,
    )

    expect(supabaseAuth.signInWithPassword).toHaveBeenCalledWith({
      email: 'ana@correo.com',
      password: 'Password1',
    })
  })

  it('redirects to a safe next path when provided and ignores unsafe next values', async () => {
    supabaseAuth.signInWithPassword.mockResolvedValue({ error: null })

    await expectRedirect(
      () =>
        loginAction(
          null,
          formDataFrom({
            email: 'ana@correo.com',
            password: 'Password1',
            next: '/recuerdos/123?foto=9',
          }),
        ),
      '/recuerdos/123?foto=9',
    )

    await expectRedirect(
      () =>
        loginAction(
          null,
          formDataFrom({
            email: 'ana@correo.com',
            password: 'Password1',
            next: 'https://evil.com',
          }),
        ),
      routes.home,
    )
  })
})

describe('signupAction', () => {
  const validSignup = () =>
    formDataFrom({
      name: '  Ana Ruiz  ',
      email: 'ANA@correo.com',
      password: 'Password1',
      terms: 'on',
    })

  it('returns fieldErrors without calling Supabase when input is invalid', async () => {
    const result = await signupAction(
      null,
      formDataFrom({ name: 'Ana Ruiz', email: 'ana@correo.com', password: 'weak' }),
    )

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.fieldErrors?.password).toBeDefined()
      expect(result.error.fieldErrors?.terms).toBeDefined()
    }
    expect(supabaseAuth.signUp).not.toHaveBeenCalled()
  })

  it('sends emailRedirectTo and trimmed display_name and returns confirmation_sent', async () => {
    supabaseAuth.signUp.mockResolvedValue({
      data: { user: { identities: [{ id: '1' }] }, session: null },
      error: null,
    })

    const result = await signupAction(null, validSignup())

    expect(supabaseAuth.signUp).toHaveBeenCalledWith({
      email: 'ana@correo.com',
      password: 'Password1',
      options: {
        emailRedirectTo: 'http://localhost:3000/auth/confirm?next=%2F',
        data: { display_name: 'Ana Ruiz' },
      },
    })
    expect(result).toEqual({
      ok: true,
      data: { outcome: 'confirmation_sent', email: 'ana@correo.com' },
    })
  })

  it('returns already_registered for duplicate error codes and obfuscated empty identities', async () => {
    supabaseAuth.signUp.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { code: 'user_already_exists' },
    })
    expect(await signupAction(null, validSignup())).toEqual({
      ok: true,
      data: { outcome: 'already_registered', email: 'ana@correo.com' },
    })

    supabaseAuth.signUp.mockResolvedValueOnce({
      data: { user: { identities: [] }, session: null },
      error: null,
    })
    expect(await signupAction(null, validSignup())).toEqual({
      ok: true,
      data: { outcome: 'already_registered', email: 'ana@correo.com' },
    })
  })

  it('returns field error for weak_password and general error for other Supabase errors', async () => {
    supabaseAuth.signUp.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { code: 'weak_password' },
    })
    expect(await signupAction(null, validSignup())).toEqual({
      ok: false,
      error: {
        message: appCopy.validation.checkFields,
        fieldErrors: { password: [authCopy.errors.weakPassword] },
      },
    })

    supabaseAuth.signUp.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { code: 'signup_disabled' },
    })
    expect(await signupAction(null, validSignup())).toEqual({
      ok: false,
      error: { message: authCopy.errors.signupDisabled },
    })
  })

  it('redirects home when signup immediately creates a session', async () => {
    supabaseAuth.signUp.mockResolvedValue({
      data: { user: { identities: [{ id: '1' }] }, session: { access_token: 'tok' } },
      error: null,
    })

    await expectRedirect(() => signupAction(null, validSignup()), routes.home)
  })
})

describe('resendConfirmationAction', () => {
  it('validates email before calling Supabase', async () => {
    const result = await resendConfirmationAction(null, formDataFrom({ email: 'invalido' }))

    expect(result.ok).toBe(false)
    expect(supabaseAuth.resend).not.toHaveBeenCalled()
  })

  it('translates errors and returns email on success', async () => {
    supabaseAuth.resend.mockResolvedValueOnce({ error: { code: 'over_email_send_rate_limit' } })
    expect(await resendConfirmationAction(null, formDataFrom({ email: 'ana@correo.com' }))).toEqual(
      {
        ok: false,
        error: { message: authCopy.errors.rateLimited },
      },
    )

    supabaseAuth.resend.mockResolvedValueOnce({ error: null })
    expect(
      await resendConfirmationAction(null, formDataFrom({ email: '  ANA@correo.com ' })),
    ).toEqual({
      ok: true,
      data: { email: 'ana@correo.com' },
    })
    expect(supabaseAuth.resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'ana@correo.com',
      options: { emailRedirectTo: 'http://localhost:3000/auth/confirm?next=%2F' },
    })
  })
})

describe('requestPasswordResetAction', () => {
  it('validates email before calling Supabase', async () => {
    const result = await requestPasswordResetAction(null, formDataFrom({ email: '' }))

    expect(result.ok).toBe(false)
    expect(supabaseAuth.resetPasswordForEmail).not.toHaveBeenCalled()
  })

  it('sends redirectTo for newPassword and hides 4xx non-rate-limit errors', async () => {
    supabaseAuth.resetPasswordForEmail.mockResolvedValueOnce({ error: null })
    expect(
      await requestPasswordResetAction(null, formDataFrom({ email: 'ana@correo.com' })),
    ).toEqual({
      ok: true,
      data: { email: 'ana@correo.com' },
    })
    expect(supabaseAuth.resetPasswordForEmail).toHaveBeenCalledWith('ana@correo.com', {
      redirectTo: 'http://localhost:3000/auth/confirm?next=%2Fnueva-contrasena',
    })

    supabaseAuth.resetPasswordForEmail.mockResolvedValueOnce({
      error: { code: 'user_not_found', status: 400 },
    })
    expect(
      await requestPasswordResetAction(null, formDataFrom({ email: 'ana@correo.com' })),
    ).toEqual({
      ok: true,
      data: { email: 'ana@correo.com' },
    })
  })

  it('returns failure on rate limit, network failures and 5xx errors', async () => {
    supabaseAuth.resetPasswordForEmail.mockResolvedValueOnce({
      error: { code: 'over_email_send_rate_limit', status: 429 },
    })
    expect(
      await requestPasswordResetAction(null, formDataFrom({ email: 'ana@correo.com' })),
    ).toEqual({
      ok: false,
      error: { message: authCopy.errors.rateLimited },
    })

    supabaseAuth.resetPasswordForEmail.mockResolvedValueOnce({
      error: { code: undefined, status: 0 },
    })
    expect(
      await requestPasswordResetAction(null, formDataFrom({ email: 'ana@correo.com' })),
    ).toEqual({
      ok: false,
      error: { message: appCopy.errors.unexpected },
    })

    supabaseAuth.resetPasswordForEmail.mockResolvedValueOnce({
      error: { code: undefined, status: 503 },
    })
    expect(
      await requestPasswordResetAction(null, formDataFrom({ email: 'ana@correo.com' })),
    ).toEqual({
      ok: false,
      error: { message: appCopy.errors.unexpected },
    })
  })
})

describe('updatePasswordAction', () => {
  const validPasswords = () => formDataFrom({ password: 'Password1', confirmation: 'Password1' })

  it('returns fieldErrors without checking session when invalid', async () => {
    const result = await updatePasswordAction(
      null,
      formDataFrom({ password: 'Password1', confirmation: 'Other123' }),
    )

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.fieldErrors?.confirmation).toEqual([authCopy.validation.passwordMismatch])
    }
    expect(supabaseAuth.getClaims).not.toHaveBeenCalled()
  })

  it('redirects to linkExpired when there is no active session', async () => {
    supabaseAuth.getClaims.mockResolvedValue({ data: null })

    await expectRedirect(() => updatePasswordAction(null, validPasswords()), routes.linkExpired)
    expect(supabaseAuth.updateUser).not.toHaveBeenCalled()
  })

  it('returns password field error on same_password or weak_password without signing out others', async () => {
    supabaseAuth.getClaims.mockResolvedValue({ data: { claims: { sub: 'u1' } } })
    supabaseAuth.updateUser.mockResolvedValueOnce({ error: { code: 'same_password' } })

    expect(await updatePasswordAction(null, validPasswords())).toEqual({
      ok: false,
      error: {
        message: appCopy.validation.checkFields,
        fieldErrors: { password: [authCopy.errors.samePassword] },
      },
    })
    expect(supabaseAuth.signOut).not.toHaveBeenCalled()
  })

  it('returns general toast error on other updateUser errors without signing out others', async () => {
    supabaseAuth.getClaims.mockResolvedValue({ data: { claims: { sub: 'u1' } } })
    supabaseAuth.updateUser.mockResolvedValueOnce({ error: { code: 'session_expired' } })

    expect(await updatePasswordAction(null, validPasswords())).toEqual({
      ok: false,
      error: { message: authCopy.errors.sessionExpired },
    })
    expect(supabaseAuth.signOut).not.toHaveBeenCalled()
  })

  it('updates password and signs out other devices on success', async () => {
    supabaseAuth.getClaims.mockResolvedValue({ data: { claims: { sub: 'u1' } } })
    supabaseAuth.updateUser.mockResolvedValue({ error: null })
    supabaseAuth.signOut.mockResolvedValue({ error: null })

    expect(await updatePasswordAction(null, validPasswords())).toEqual({ ok: true, data: null })
    expect(supabaseAuth.updateUser).toHaveBeenCalledWith({ password: 'Password1' })
    expect(supabaseAuth.signOut).toHaveBeenCalledWith({ scope: 'others' })
  })
})

describe('signOutAction', () => {
  it('signs out and redirects to login', async () => {
    supabaseAuth.signOut.mockResolvedValue({ error: null })

    await expectRedirect(() => signOutAction(), routes.login)
    expect(supabaseAuth.signOut).toHaveBeenCalledTimes(1)
  })
})
