import { describe, expect, it } from 'vitest'
import {
  INITIAL_PUBLIC_LINK_STATE,
  publicLinkReducer,
} from '@/features/memories/hooks/publicLink.reducer'
import type { MemoryPublicLink } from '@/features/memories/types'

const sampleLink: MemoryPublicLink = {
  id: '11111111-1111-4111-8111-111111111111',
  token: 'k7Qm2xPa9RfT4wLb8nZc3v',
  url: 'https://dandays.app/r/k7Qm2xPa9RfT4wLb8nZc3v',
  accessMode: 'view_only',
  createdAt: '2026-12-21T15:00:00Z',
}

const rotatedLink: MemoryPublicLink = {
  id: '22222222-2222-4222-8222-222222222222',
  token: 'z9Xp4kLm2QaB7wNc5rYd1s',
  url: 'https://dandays.app/r/z9Xp4kLm2QaB7wNc5rYd1s',
  accessMode: 'view_only',
  createdAt: '2026-12-21T16:00:00Z',
}

describe('publicLinkReducer', () => {
  it('handles loading and empty public link result', () => {
    let state = publicLinkReducer(INITIAL_PUBLIC_LINK_STATE, { type: 'load_start' })
    expect(state.loading).toBe(true)
    expect(state.loadError).toBeNull()

    state = publicLinkReducer(state, { type: 'load_success', link: null })
    expect(state.loading).toBe(false)
    expect(state.link).toBeNull()
    expect(state.qrDataUrl).toBeNull()
  })

  it('handles load errors and preserves previous qr when url is unchanged', () => {
    let state = publicLinkReducer(INITIAL_PUBLIC_LINK_STATE, {
      type: 'load_success',
      link: sampleLink,
    })
    state = publicLinkReducer(state, {
      type: 'set_qr_data_url',
      url: 'data:image/png;base64,abc',
    })
    state = publicLinkReducer(state, { type: 'load_start' })
    state = publicLinkReducer(state, { type: 'load_success', link: sampleLink })
    expect(state.qrDataUrl).toBe('data:image/png;base64,abc')

    state = publicLinkReducer(state, { type: 'load_error', message: 'Error de red' })
    expect(state.loading).toBe(false)
    expect(state.loadError).toBe('Error de red')
  })

  it('manages modals, enabling, rotating, and disabling transitions', () => {
    let state = publicLinkReducer(INITIAL_PUBLIC_LINK_STATE, {
      type: 'load_success',
      link: null,
    })

    state = publicLinkReducer(state, { type: 'open_modal', modal: 'enable' })
    expect(state.modal).toBe('enable')

    state = publicLinkReducer(state, { type: 'action_start', action: 'enable' })
    expect(state.pendingAction).toBe('enable')

    state = publicLinkReducer(state, { type: 'close_modal' })
    expect(state.modal).toBe('enable')

    state = publicLinkReducer(state, { type: 'enable_success', link: sampleLink })
    expect(state.pendingAction).toBeNull()
    expect(state.modal).toBeNull()
    expect(state.link).toEqual(sampleLink)

    state = publicLinkReducer(state, {
      type: 'set_qr_data_url',
      url: 'data:image/png;base64,old',
    })
    state = publicLinkReducer(state, { type: 'open_modal', modal: 'rotate' })
    state = publicLinkReducer(state, { type: 'action_start', action: 'rotate' })
    state = publicLinkReducer(state, { type: 'rotate_success', link: rotatedLink })
    expect(state.link).toEqual(rotatedLink)
    expect(state.qrDataUrl).toBeNull()
    expect(state.modal).toBeNull()

    state = publicLinkReducer(state, { type: 'open_modal', modal: 'disable' })
    state = publicLinkReducer(state, { type: 'action_start', action: 'disable' })
    state = publicLinkReducer(state, { type: 'disable_success' })
    expect(state.link).toBeNull()
    expect(state.qrDataUrl).toBeNull()
    expect(state.modal).toBeNull()
  })

  it('reverts modal and pending state on action error without losing previous link', () => {
    let state = publicLinkReducer(INITIAL_PUBLIC_LINK_STATE, {
      type: 'load_success',
      link: sampleLink,
    })
    state = publicLinkReducer(state, { type: 'open_modal', modal: 'disable' })
    state = publicLinkReducer(state, { type: 'action_start', action: 'disable' })
    state = publicLinkReducer(state, { type: 'action_error' })

    expect(state.pendingAction).toBeNull()
    expect(state.modal).toBeNull()
    expect(state.link).toEqual(sampleLink)
  })
})
