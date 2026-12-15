import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/lib/routes'
import { expectRedirect, mockRedirect } from '@/test/next-redirect'

const { supabaseAuth, createSupabaseServerClientMock } = vi.hoisted(() => {
  const auth = {
    verifyOtp: vi.fn(),
    exchangeCodeForSession: vi.fn(),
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

import { GET } from '@/app/auth/confirm/route'

function requestFor(query: string): NextRequest {
  return new NextRequest(`http://localhost:3000/auth/confirm${query}`)
}

beforeEach(() => {
  createSupabaseServerClientMock.mockClear()
  supabaseAuth.verifyOtp.mockReset()
  supabaseAuth.exchangeCodeForSession.mockReset()
})

describe('GET /auth/confirm', () => {
  it('verifies token_hash with valid type and redirects to safe next or recovery fallback', async () => {
    supabaseAuth.verifyOtp.mockResolvedValue({ error: null })

    await expectRedirect(
      () => GET(requestFor('?token_hash=abc&type=signup&next=%2Fcarpetas')),
      '/carpetas',
    )
    expect(supabaseAuth.verifyOtp).toHaveBeenCalledWith({ type: 'signup', token_hash: 'abc' })

    await expectRedirect(() => GET(requestFor('?token_hash=rec&type=recovery')), routes.newPassword)
  })

  it('redirects to linkExpired when verifyOtp fails or type is invalid without code', async () => {
    supabaseAuth.verifyOtp.mockResolvedValueOnce({ error: { message: 'expired' } })
    await expectRedirect(() => GET(requestFor('?token_hash=abc&type=email')), routes.linkExpired)

    await expectRedirect(() => GET(requestFor('?token_hash=abc&type=invalid')), routes.linkExpired)
    expect(createSupabaseServerClientMock).toHaveBeenCalledTimes(1)
  })

  it('exchanges PKCE code and falls back to code when token_hash type is invalid', async () => {
    supabaseAuth.exchangeCodeForSession.mockResolvedValue({ error: null })

    await expectRedirect(() => GET(requestFor('?code=pkce-1&type=recovery')), routes.newPassword)
    expect(supabaseAuth.exchangeCodeForSession).toHaveBeenCalledWith('pkce-1')

    await expectRedirect(() => GET(requestFor('?token_hash=abc&type=bad&code=pkce-2')), routes.home)
    expect(supabaseAuth.exchangeCodeForSession).toHaveBeenCalledWith('pkce-2')
  })

  it('prefers verifyOtp over code when both token_hash with valid type and code are present', async () => {
    supabaseAuth.verifyOtp.mockResolvedValue({ error: null })

    await expectRedirect(
      () => GET(requestFor('?token_hash=abc&type=signup&code=pkce-1')),
      routes.home,
    )
    expect(supabaseAuth.verifyOtp).toHaveBeenCalledTimes(1)
    expect(supabaseAuth.exchangeCodeForSession).not.toHaveBeenCalled()
  })

  it('rejects empty parameters without creating a Supabase client', async () => {
    await expectRedirect(() => GET(requestFor('')), routes.linkExpired)
    await expectRedirect(
      () => GET(requestFor('?code=&token_hash=&type=signup')),
      routes.linkExpired,
    )
    expect(createSupabaseServerClientMock).not.toHaveBeenCalled()
  })

  it('sanitizes unsafe next targets using recovery or home fallback', async () => {
    supabaseAuth.verifyOtp.mockResolvedValue({ error: null })

    await expectRedirect(
      () => GET(requestFor('?token_hash=abc&type=signup&next=https%3A%2F%2Fevil.com')),
      routes.home,
    )
    await expectRedirect(
      () => GET(requestFor('?token_hash=abc&type=recovery&next=%2F%2Fevil.com')),
      routes.newPassword,
    )
    await expectRedirect(
      () => GET(requestFor('?token_hash=abc&type=signup&next=%2Fauth%2Fsignout')),
      routes.home,
    )
  })
})
