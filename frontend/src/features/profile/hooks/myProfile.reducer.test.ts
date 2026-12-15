import { describe, expect, it } from 'vitest'
import {
  createInitialMyProfileState,
  myProfileReducer,
} from '@/features/profile/hooks/myProfile.reducer'

describe('myProfileReducer', () => {
  it('tracks name/username edits, discard, and save lifecycle', () => {
    let state = createInitialMyProfileState('Ana Ruiz', 'ana.ruiz')

    state = myProfileReducer(state, { type: 'set_display_name', value: 'Ana Ruiz Morales' })
    state = myProfileReducer(state, { type: 'save_start' })
    expect(state.saving).toBe(true)

    state = myProfileReducer(state, {
      type: 'save_success',
      displayName: 'Ana Ruiz Morales',
      username: 'ana.ruiz',
    })
    expect(state.saving).toBe(false)
    expect(state.displayName).toBe('Ana Ruiz Morales')

    state = myProfileReducer(state, { type: 'set_username', value: 'ana.nueva' })
    state = myProfileReducer(state, {
      type: 'discard',
      displayName: 'Ana Ruiz Morales',
      username: 'ana.ruiz',
    })
    expect(state.username).toBe('ana.ruiz')
  })

  it('bumps refreshNonce on save_username_taken and clears it once username changes', () => {
    let state = createInitialMyProfileState('Ana Ruiz', 'ana.ruiz')
    state = myProfileReducer(state, { type: 'set_username', value: 'ana.ocupada' })
    state = myProfileReducer(state, { type: 'save_username_taken', username: 'ana.ocupada' })

    expect(state.takenUsername).toBe('ana.ocupada')
    expect(state.refreshNonce).toBe(1)

    state = myProfileReducer(state, { type: 'set_username', value: 'ana.libre' })
    expect(state.takenUsername).toBeNull()
  })

  it('handles photo states and navigation leave guard', () => {
    let state = createInitialMyProfileState('Ana Ruiz', 'ana.ruiz')
    state = myProfileReducer(state, { type: 'set_photo_menu', open: true })
    expect(state.photoMenuOpen).toBe(true)

    state = myProfileReducer(state, { type: 'photo_start' })
    expect(state.photoBusy).toBe(true)
    expect(state.photoMenuOpen).toBe(false)

    state = myProfileReducer(state, { type: 'photo_error', message: 'Muy pesada' })
    expect(state.photoBusy).toBe(false)
    expect(state.photoError).toBe('Muy pesada')

    state = myProfileReducer(state, { type: 'request_leave', href: '/personas' })
    expect(state.pendingLeaveHref).toBe('/personas')

    state = myProfileReducer(state, { type: 'cancel_leave' })
    expect(state.pendingLeaveHref).toBeNull()
  })
})
