import { NextRequest, NextResponse } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/lib/routes'

const { refreshSessionMock } = vi.hoisted(() => ({
  refreshSessionMock: vi.fn(),
}))

vi.mock('@/lib/supabase/proxy', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/supabase/proxy')>()
  return {
    ...actual,
    refreshSession: refreshSessionMock,
  }
})

import { proxy } from '@/proxy'

function requestFor(path: string): NextRequest {
  return new NextRequest(`http://localhost:3000${path}`)
}

beforeEach(() => {
  refreshSessionMock.mockReset()
})

describe('proxy route protection', () => {
  it.each(['/enlace-vencido', '/auth/confirm', '/auth/callback', '/auth/signout'])(
    'allows public route %s without refreshing session',
    async (path) => {
      const response = await proxy(requestFor(path))

      expect(response.headers.get('location')).toBeNull()
      expect(refreshSessionMock).not.toHaveBeenCalled()
    },
  )

  it.each([routes.login, routes.signup, routes.resetRequest])(
    'allows guest-only route %s when anonymous and redirects home with cookies when authenticated',
    async (path) => {
      const anonResponse = NextResponse.next()
      refreshSessionMock.mockResolvedValueOnce({ response: anonResponse, isAuthenticated: false })
      expect(await proxy(requestFor(path))).toBe(anonResponse)

      const authResponse = NextResponse.next()
      authResponse.cookies.set('sb-session', 'refreshed', { httpOnly: true, path: '/' })
      refreshSessionMock.mockResolvedValueOnce({ response: authResponse, isAuthenticated: true })

      const redirected = await proxy(requestFor(path))
      expect(redirected.headers.get('location')).toBe('http://localhost:3000/')
      expect(redirected.cookies.get('sb-session')?.value).toBe('refreshed')
    },
  )

  it('honors a safe ?next= destination when an authenticated user visits /entrar', async () => {
    refreshSessionMock.mockResolvedValueOnce({
      response: NextResponse.next(),
      isAuthenticated: true,
    })
    const safeRedirect = await proxy(requestFor('/entrar?next=%2Frecuerdos%2F123'))
    expect(safeRedirect.headers.get('location')).toBe('http://localhost:3000/recuerdos/123')

    refreshSessionMock.mockResolvedValueOnce({
      response: NextResponse.next(),
      isAuthenticated: true,
    })
    const unsafeRedirect = await proxy(requestFor('/entrar?next=%2F%2Fevil.test'))
    expect(unsafeRedirect.headers.get('location')).toBe('http://localhost:3000/')
  })

  it('redirects anonymous visitors of /nueva-contrasena to /enlace-vencido', async () => {
    refreshSessionMock.mockResolvedValueOnce({
      response: NextResponse.next(),
      isAuthenticated: false,
    })
    const anon = await proxy(requestFor(routes.newPassword))
    expect(anon.headers.get('location')).toBe('http://localhost:3000/enlace-vencido')

    const authedResponse = NextResponse.next()
    refreshSessionMock.mockResolvedValueOnce({ response: authedResponse, isAuthenticated: true })
    expect(await proxy(requestFor(routes.newPassword))).toBe(authedResponse)
  })

  it('rewrites anonymous visitors of home to /landing preserving cookies and passes authenticated users through', async () => {
    const anonResponse = NextResponse.next()
    anonResponse.cookies.set('sb-anon', 'cookie-val', { httpOnly: true, path: '/' })
    refreshSessionMock.mockResolvedValueOnce({
      response: anonResponse,
      isAuthenticated: false,
    })
    const anon = await proxy(requestFor('/'))
    expect(anon.headers.get('location')).toBeNull()
    expect(anon.headers.get('x-middleware-rewrite')).toBe('http://localhost:3000/landing')
    expect(anon.cookies.get('sb-anon')?.value).toBe('cookie-val')

    const authedResponse = NextResponse.next()
    refreshSessionMock.mockResolvedValueOnce({ response: authedResponse, isAuthenticated: true })
    expect(await proxy(requestFor('/'))).toBe(authedResponse)
  })

  it('allows anonymous visitors of /landing and redirects authenticated users to home', async () => {
    const anonResponse = NextResponse.next()
    refreshSessionMock.mockResolvedValueOnce({
      response: anonResponse,
      isAuthenticated: false,
    })
    expect(await proxy(requestFor('/landing'))).toBe(anonResponse)

    const authResponse = NextResponse.next()
    authResponse.cookies.set('sb-session', 'refreshed', { httpOnly: true, path: '/' })
    refreshSessionMock.mockResolvedValueOnce({
      response: authResponse,
      isAuthenticated: true,
    })
    const authed = await proxy(requestFor('/landing'))
    expect(authed.headers.get('location')).toBe('http://localhost:3000/')
    expect(authed.cookies.get('sb-session')?.value).toBe('refreshed')
  })

  it.each(['/personas', '/bienvenida', '/recuerdos/123?foto=abc', '/auth'])(
    'protects route %s by redirecting anonymous users to login with ?next=',
    async (path) => {
      refreshSessionMock.mockResolvedValueOnce({
        response: NextResponse.next(),
        isAuthenticated: false,
      })
      const anon = await proxy(requestFor(path))
      expect(anon.headers.get('location')).toBe(
        `http://localhost:3000/entrar?next=${encodeURIComponent(path)}`,
      )

      const authedResponse = NextResponse.next()
      refreshSessionMock.mockResolvedValueOnce({ response: authedResponse, isAuthenticated: true })
      expect(await proxy(requestFor(path))).toBe(authedResponse)
    },
  )
})
