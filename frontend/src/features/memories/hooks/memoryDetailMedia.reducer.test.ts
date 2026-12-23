import { describe, expect, it } from 'vitest'
import {
  applyMemoryMediaOverrides,
  buildMediaSeedKey,
  createInitialMemoryDetailMediaState,
  memoryDetailMediaReducer,
} from '@/features/memories/hooks/memoryDetailMedia.reducer'
import type { MediaItem } from '@/features/memories/types'

const baseMedia: MediaItem = {
  id: 'media-1',
  kind: 'photo',
  url: 'https://example.com/1.jpg',
  uploadedBy: { userId: 'user-1', displayName: 'Ana Pérez', avatarUrl: null },
  isCover: false,
  counts: { comments: 1, likes: 1 },
  likedByMe: false,
  myReaction: null,
  reactionCounts: { like: 1, love: 0, haha: 0, sad: 0, wow: 0 },
  canDelete: true,
  createdAt: '2026-12-20T12:00:00Z',
}

describe('memoryDetailMediaReducer', () => {
  it('applies optimistic reaction, commits, and reverts cleanly', () => {
    const seedKey = buildMediaSeedKey([baseMedia])
    let state = createInitialMemoryDetailMediaState(seedKey)

    const optimistic = {
      likeCount: 2,
      likedByMe: true,
      myReaction: 'love' as const,
      reactionCounts: { like: 1, love: 1, haha: 0, sad: 0, wow: 0 },
    }
    state = memoryDetailMediaReducer(state, {
      type: 'optimistic_react',
      seedKey,
      mediaId: 'media-1',
      like: optimistic,
    })

    expect(state.reactingIds).toEqual(['media-1'])
    expect(
      applyMemoryMediaOverrides([baseMedia], state.likeOverrides, state.commentDeltas)[0],
    ).toMatchObject({
      myReaction: 'love',
      likedByMe: true,
      counts: { comments: 1, likes: 2 },
    })

    state = memoryDetailMediaReducer(state, {
      type: 'revert_react',
      mediaId: 'media-1',
      previous: undefined,
    })
    expect(state.reactingIds).toEqual([])
    expect(
      applyMemoryMediaOverrides([baseMedia], state.likeOverrides, state.commentDeltas)[0],
    ).toMatchObject({
      myReaction: null,
      counts: { comments: 1, likes: 1 },
    })
  })

  it('tracks comment deltas and preserves quickSheet across seed changes', () => {
    const seedKey1 = buildMediaSeedKey([baseMedia])
    let state = createInitialMemoryDetailMediaState(seedKey1)

    state = memoryDetailMediaReducer(state, {
      type: 'open_sheet',
      mediaId: 'media-1',
      mode: 'mobile',
    })
    state = memoryDetailMediaReducer(state, {
      type: 'comment_added',
      seedKey: seedKey1,
      mediaId: 'media-1',
    })

    expect(
      applyMemoryMediaOverrides([baseMedia], state.likeOverrides, state.commentDeltas)[0]?.counts
        .comments,
    ).toBe(2)

    const updatedServerMedia: MediaItem = {
      ...baseMedia,
      counts: { comments: 2, likes: 1 },
    }
    const seedKey2 = buildMediaSeedKey([updatedServerMedia])
    state = memoryDetailMediaReducer(state, {
      type: 'commit_react',
      seedKey: seedKey2,
      mediaId: 'media-1',
      like: {
        likeCount: 2,
        likedByMe: true,
        myReaction: 'wow',
        reactionCounts: { like: 1, love: 0, haha: 0, sad: 0, wow: 1 },
      },
    })

    expect(state.quickSheet).toEqual({ mediaId: 'media-1', mode: 'mobile' })
    expect(state.commentDeltas).toEqual({})
    expect(
      applyMemoryMediaOverrides([updatedServerMedia], state.likeOverrides, state.commentDeltas)[0]
        ?.counts.comments,
    ).toBe(2)
  })
})
