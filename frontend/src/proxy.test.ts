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

  it.each(['/', '/bienvenida', '/carpetas/123', '/auth'])(
    'protects route %s by redirecting anonymous users to login',
    async (path) => {
      refreshSessionMock.mockResolvedValueOnce({
        response: NextResponse.next(),
        isAuthenticated: false,
      })
      const anon = await proxy(requestFor(path))
      expect(anon.headers.get('location')).toBe('http://localhost:3000/entrar')

      const authedResponse = NextResponse.next()
      refreshSessionMock.mockResolvedValueOnce({ response: authedResponse, isAuthenticated: true })
      expect(await proxy(requestFor(path))).toBe(authedResponse)
    },
  )
})
