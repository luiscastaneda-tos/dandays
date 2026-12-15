import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/lib/routes'
import { expectRedirect, mockRedirect } from '@/test/next-redirect'

const { signOutMock, createSupabaseServerClientMock } = vi.hoisted(() => {
  const signOut = vi.fn()
  return {
    signOutMock: signOut,
    createSupabaseServerClientMock: vi.fn(async () => ({ auth: { signOut } })),
  }
})

vi.mock('next/navigation', () => ({
  redirect: mockRedirect,
}))

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: createSupabaseServerClientMock,
}))

import { GET } from '@/app/auth/signout/route'

beforeEach(() => {
  createSupabaseServerClientMock.mockClear()
  signOutMock.mockReset()
})

describe('GET /auth/signout', () => {
  it('signs out locally and redirects to login', async () => {
    signOutMock.mockResolvedValue({ error: null })

    await expectRedirect(() => GET(), routes.login)
    expect(signOutMock).toHaveBeenCalledWith({ scope: 'local' })
  })
})
