import { describe, expect, it } from 'vitest'
import {
  applyMediaLikeOverrides,
  createInitialMediaGalleryState,
  mediaGalleryReducer,
} from '@/features/memories/hooks/mediaGallery.reducer'
import type { MediaItem } from '@/features/memories/types'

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

  it('stores media like overrides and applies them cleanly across state reads and resets', () => {
    const baseItem: MediaItem = {
      id: 'media-1',
      kind: 'photo',
      url: 'https://example.com/1.jpg',
      uploadedBy: { userId: 'u-1', displayName: 'Ana', avatarUrl: null },
      isCover: false,
      counts: { comments: 0, likes: 1 },
      likedByMe: false,
      myReaction: null,
      reactionCounts: { like: 1, love: 0, haha: 0, sad: 0, wow: 0 },
      canDelete: true,
      createdAt: '2026-12-20T12:00:00Z',
    }

    let state = createInitialMediaGalleryState('seed-1', null)
    state = mediaGalleryReducer(state, {
      type: 'update_like',
      mediaId: 'media-1',
      like: {
        likeCount: 2,
        likedByMe: true,
        myReaction: 'love',
        reactionCounts: { like: 1, love: 1, haha: 0, sad: 0, wow: 0 },
      },
    })

    const [updated] = applyMediaLikeOverrides([baseItem], state.likeOverrides)
    expect(updated).toMatchObject({
      likedByMe: true,
      myReaction: 'love',
      counts: { comments: 0, likes: 2 },
      reactionCounts: { like: 1, love: 1, haha: 0, sad: 0, wow: 0 },
    })

    state = mediaGalleryReducer(state, { type: 'reset', seedKey: 'seed-2', nextCursor: null })
    expect(state.likeOverrides).toEqual({})
  })

  it('tracks optimistic reactions, reverts cleanly on error, and adjusts comment counts', () => {
    const baseItem: MediaItem = {
      id: 'media-1',
      kind: 'photo',
      url: 'https://example.com/1.jpg',
      uploadedBy: { userId: 'u-1', displayName: 'Ana', avatarUrl: null },
      isCover: false,
      counts: { comments: 1, likes: 1 },
      likedByMe: false,
      myReaction: null,
      reactionCounts: { like: 1, love: 0, haha: 0, sad: 0, wow: 0 },
      canDelete: true,
      createdAt: '2026-12-20T12:00:00Z',
    }

    let state = createInitialMediaGalleryState('seed-1', null)
    const optimisticLike = {
      likeCount: 2,
      likedByMe: true,
      myReaction: 'wow' as const,
      reactionCounts: { like: 1, love: 0, haha: 0, sad: 0, wow: 1 },
    }
    state = mediaGalleryReducer(state, {
      type: 'optimistic_react',
      mediaId: 'media-1',
      like: optimisticLike,
    })
    expect(state.reactingIds).toEqual(['media-1'])

    state = mediaGalleryReducer(state, {
      type: 'revert_react',
      mediaId: 'media-1',
      previous: undefined,
    })
    expect(state.reactingIds).toEqual([])
    expect(state.likeOverrides).toEqual({})

    state = mediaGalleryReducer(state, {
      type: 'adjust_comment_count',
      mediaId: 'media-1',
      delta: 1,
    })
    state = mediaGalleryReducer(state, {
      type: 'adjust_comment_count',
      mediaId: 'media-1',
      delta: -5,
    })
    const [clamped] = applyMediaLikeOverrides([baseItem], state.likeOverrides, state.commentDeltas)
    expect(clamped?.counts.comments).toBe(0)

    state = mediaGalleryReducer(state, {
      type: 'open_quick_sheet',
      mediaId: 'media-1',
      mode: 'desktop',
    })
    expect(state.quickSheet).toEqual({ mediaId: 'media-1', mode: 'desktop' })
    state = mediaGalleryReducer(state, { type: 'start_selecting' })
    expect(state.quickSheet).toBeNull()
  })
})
