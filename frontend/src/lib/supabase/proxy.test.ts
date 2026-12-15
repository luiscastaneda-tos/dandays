import { NextRequest, NextResponse } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type CookieEntry = {
  name: string
  value: string
  options?: Record<string, unknown>
}

type CookieAdapter = {
  getAll: () => unknown[]
  setAll: (cookies: CookieEntry[], headers: Record<string, string>) => void
}

const { createServerClientMock, getClaimsMock, capturedAdapter } = vi.hoisted(() => {
  const getClaims = vi.fn()
  const holder: { current: CookieAdapter | null } = { current: null }
  const createServerClient = vi.fn(
    (_url: string, _key: string, options: { cookies: CookieAdapter }) => {
      holder.current = options.cookies
      return { auth: { getClaims } }
    },
  )
  return {
    createServerClientMock: createServerClient,
    getClaimsMock: getClaims,
    capturedAdapter: holder,
  }
})

vi.mock('@supabase/ssr', () => ({
  createServerClient: createServerClientMock,
}))

import { redirectKeepingSession, refreshSession } from '@/lib/supabase/proxy'

beforeEach(() => {
  createServerClientMock.mockClear()
  getClaimsMock.mockReset()
  capturedAdapter.current = null
})

describe('redirectKeepingSession', () => {
  it('copies refreshed cookies and cache headers while omitting unrelated headers', () => {
    const refreshed = NextResponse.next()
    refreshed.cookies.set('sb-access', 'token-1', { httpOnly: true, sameSite: 'lax', path: '/' })
    refreshed.headers.set('cache-control', 'no-store')
    refreshed.headers.set('expires', '0')
    refreshed.headers.set('pragma', 'no-cache')
    refreshed.headers.set('x-unrelated', 'ignore-me')

    const redirected = redirectKeepingSession(new URL('http://localhost:3000/entrar'), refreshed)

    expect(redirected.headers.get('location')).toBe('http://localhost:3000/entrar')
    expect(redirected.cookies.get('sb-access')).toMatchObject({
      name: 'sb-access',
      value: 'token-1',
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    })
    expect(redirected.headers.get('cache-control')).toBe('no-store')
    expect(redirected.headers.get('expires')).toBe('0')
    expect(redirected.headers.get('pragma')).toBe('no-cache')
    expect(redirected.headers.get('x-unrelated')).toBeNull()
  })
})

describe('refreshSession', () => {
  it('reports authentication status from getClaims and applies setAll cookies and headers', async () => {
    const request = new NextRequest('http://localhost:3000/', {
      headers: { cookie: 'sb-old=1' },
    })
    getClaimsMock.mockImplementationOnce(async () => {
      capturedAdapter.current?.setAll(
        [{ name: 'sb-new', value: '2', options: { httpOnly: true, path: '/' } }],
        { 'cache-control': 'private, no-store' },
      )
      return { data: { claims: { sub: 'u1' } } }
    })

    const authed = await refreshSession(request)

    expect(authed.isAuthenticated).toBe(true)
    expect(request.cookies.get('sb-new')?.value).toBe('2')
    expect(authed.response.cookies.get('sb-new')?.value).toBe('2')
    expect(authed.response.headers.get('cache-control')).toBe('private, no-store')

    getClaimsMock.mockResolvedValueOnce({ data: null })
    const anon = await refreshSession(new NextRequest('http://localhost:3000/'))
    expect(anon.isAuthenticated).toBe(false)
  })
})
