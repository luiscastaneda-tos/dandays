import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/lib/routes'
import { expectRedirect, mockRedirect } from '@/test/next-redirect'

const { exchangeCodeForSessionMock, createSupabaseServerClientMock } = vi.hoisted(() => {
  const exchangeCodeForSession = vi.fn()
  return {
    exchangeCodeForSessionMock: exchangeCodeForSession,
    createSupabaseServerClientMock: vi.fn(async () => ({
      auth: { exchangeCodeForSession },
    })),
  }
})

vi.mock('next/navigation', () => ({
  redirect: mockRedirect,
}))

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: createSupabaseServerClientMock,
}))

import { GET } from '@/app/auth/callback/route'

const OAUTH_FAILED = `${routes.login}?error=oauth`

function requestFor(query: string): NextRequest {
  return new NextRequest(`http://localhost:3000/auth/callback${query}`)
}

beforeEach(() => {
  createSupabaseServerClientMock.mockClear()
  exchangeCodeForSessionMock.mockReset()
})

describe('GET /auth/callback', () => {
  it('redirects to login oauth error when code is missing or blank without calling Supabase', async () => {
    await expectRedirect(() => GET(requestFor('')), OAUTH_FAILED)
    await expectRedirect(() => GET(requestFor('?code=%20%20')), OAUTH_FAILED)
    expect(createSupabaseServerClientMock).not.toHaveBeenCalled()
  })

  it('redirects to login oauth error when exchanging code fails', async () => {
    exchangeCodeForSessionMock.mockResolvedValue({ error: { message: 'bad code' } })

    await expectRedirect(() => GET(requestFor('?code=abc')), OAUTH_FAILED)
    expect(exchangeCodeForSessionMock).toHaveBeenCalledWith('abc')
  })

  it('redirects to safe next or home on success', async () => {
    exchangeCodeForSessionMock.mockResolvedValue({ error: null })

    await expectRedirect(() => GET(requestFor('?code=abc&next=%2Fcarpetas')), '/carpetas')
    await expectRedirect(() => GET(requestFor('?code=abc&next=%2F%2Fevil.com')), routes.home)
    await expectRedirect(() => GET(requestFor('?code=abc')), routes.home)
  })
})
