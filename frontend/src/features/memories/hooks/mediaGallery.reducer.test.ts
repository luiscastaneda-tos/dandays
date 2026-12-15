import { describe, expect, it } from 'vitest'
import {
  createInitialMediaGalleryState,
  mediaGalleryReducer,
} from '@/features/memories/hooks/mediaGallery.reducer'

describe('mediaGalleryReducer', () => {
  it('toggles selection and clears it when the filter changes or selecting stops', () => {
    let state = createInitialMediaGalleryState('seed', null)
    state = mediaGalleryReducer(state, { type: 'start_selecting' })
    state = mediaGalleryReducer(state, { type: 'toggle_selected', mediaId: 'a' })
    state = mediaGalleryReducer(state, { type: 'toggle_selected', mediaId: 'b' })
    state = mediaGalleryReducer(state, { type: 'toggle_selected', mediaId: 'a' })
    expect(state.selectedIds).toEqual(['b'])

    state = mediaGalleryReducer(state, { type: 'set_filter', filter: 'photo' })
    expect(state.selectedIds).toEqual([])
    expect(state.selecting).toBe(true)

    state = mediaGalleryReducer(state, { type: 'toggle_selected', mediaId: 'c' })
    state = mediaGalleryReducer(state, { type: 'stop_selecting' })
    expect(state).toMatchObject({ selecting: false, selectedIds: [] })
  })

  it('hides removed items right away and drops them from the selection', () => {
    let state = createInitialMediaGalleryState('seed', null)
    state = mediaGalleryReducer(state, { type: 'start_selecting' })
    state = mediaGalleryReducer(state, { type: 'toggle_selected', mediaId: 'a' })
    state = mediaGalleryReducer(state, { type: 'toggle_selected', mediaId: 'b' })
    state = mediaGalleryReducer(state, { type: 'removed', mediaIds: ['a'] })
    expect(state.removedIds).toEqual(['a'])
    expect(state.selectedIds).toEqual(['b'])
  })

  it('keeps loaded pages until a new seed resets them', () => {
    let state = createInitialMediaGalleryState('seed-1', 'cursor-1')
    state = mediaGalleryReducer(state, { type: 'load_start' })
    expect(state.loadingMore).toBe(true)
    state = mediaGalleryReducer(state, { type: 'load_success', items: [], nextCursor: null })
    expect(state).toMatchObject({ loadingMore: false, nextCursor: null })

    state = mediaGalleryReducer(state, { type: 'removed', mediaIds: ['x'] })
    state = mediaGalleryReducer(state, { type: 'reset', seedKey: 'seed-2', nextCursor: 'c2' })
    expect(state).toMatchObject({ seedKey: 'seed-2', removedIds: [], nextCursor: 'c2' })
  })
})
