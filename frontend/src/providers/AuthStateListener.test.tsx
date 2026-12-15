import { render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type AuthCallback = (event: string) => void

const { refreshMock, unsubscribeMock, listenerRef } = vi.hoisted(() => ({
  refreshMock: vi.fn(),
  unsubscribeMock: vi.fn(),
  listenerRef: { current: null as AuthCallback | null },
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock }),
}))

vi.mock('@/lib/supabase/client', () => ({
  createSupabaseBrowserClient: () => ({
    auth: {
      onAuthStateChange: (callback: AuthCallback) => {
        listenerRef.current = callback
        return { data: { subscription: { unsubscribe: unsubscribeMock } } }
      },
    },
  }),
}))

import { AuthStateListener } from '@/providers/AuthStateListener'

beforeEach(() => {
  refreshMock.mockReset()
  unsubscribeMock.mockReset()
  listenerRef.current = null
})

describe('AuthStateListener', () => {
  it('refreshes the router only on SIGNED_OUT and unsubscribes on unmount', () => {
    const { unmount } = render(
      <AuthStateListener>
        <span>Contenido</span>
      </AuthStateListener>,
    )

    listenerRef.current?.('SIGNED_IN')
    listenerRef.current?.('TOKEN_REFRESHED')
    expect(refreshMock).not.toHaveBeenCalled()

    listenerRef.current?.('SIGNED_OUT')
    expect(refreshMock).toHaveBeenCalledTimes(1)

    unmount()
    expect(unsubscribeMock).toHaveBeenCalledTimes(1)
  })
})
