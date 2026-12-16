import { describe, expect, it } from 'vitest'
import { createInitialPrivacyState, privacyReducer } from '@/features/account/hooks/privacy.reducer'
import type { PrivacySettings } from '@/features/account/types'

const INITIAL: PrivacySettings = {
  findableBy: 'name_or_username',
  linkRequests: 'anyone',
  showNetwork: true,
  pendingIncomingRequests: 2,
}

describe('privacyReducer', () => {
  it('applies optimistic update and commits on save_success', () => {
    let state = createInitialPrivacyState(INITIAL)
    state = privacyReducer(state, { type: 'start_findable', value: 'username_only' })

    expect(state.displayed.findableBy).toBe('username_only')
    expect(state.confirmed.findableBy).toBe('name_or_username')
    expect(state.saving.findableBy).toBe(true)

    state = privacyReducer(state, {
      type: 'save_success',
      card: 'findableBy',
      server: { ...INITIAL, findableBy: 'username_only', pendingIncomingRequests: 1 },
    })

    expect(state.confirmed.findableBy).toBe('username_only')
    expect(state.confirmed.pendingIncomingRequests).toBe(1)
    expect(state.saving.findableBy).toBe(false)
    expect(state.errors.findableBy).toBeNull()
  })

  it('rolls back only the failing card without clobbering another card saving concurrently', () => {
    let state = createInitialPrivacyState(INITIAL)
    state = privacyReducer(state, { type: 'start_findable', value: 'username_only' })
    state = privacyReducer(state, { type: 'start_show_network', value: false })

    state = privacyReducer(state, {
      type: 'save_error',
      card: 'showNetwork',
      message: 'No pudimos guardar',
    })

    expect(state.displayed.showNetwork).toBe(true)
    expect(state.errors.showNetwork).toBe('No pudimos guardar')
    expect(state.saving.showNetwork).toBe(false)
    expect(state.displayed.findableBy).toBe('username_only')
    expect(state.saving.findableBy).toBe(true)

    state = privacyReducer(state, {
      type: 'save_success',
      card: 'findableBy',
      server: { ...INITIAL, findableBy: 'username_only' },
    })
    expect(state.confirmed.findableBy).toBe('username_only')
    expect(state.confirmed.showNetwork).toBe(true)
    expect(state.errors.showNetwork).toBe('No pudimos guardar')
  })
})
