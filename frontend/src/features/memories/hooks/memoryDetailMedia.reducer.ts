import type { LikeStateData, MediaItem } from '@/features/memories/types'

export type QuickSheetTarget = {
  mediaId: string
  mode: 'desktop' | 'mobile'
} | null

export type MemoryDetailMediaState = {
  seedKey: string
  likeOverrides: Record<string, LikeStateData>
  commentDeltas: Record<string, number>
  reactingIds: string[]
  quickSheet: QuickSheetTarget
}

export type MemoryDetailMediaAction =
  | {
      type: 'optimistic_react'
      seedKey: string
      mediaId: string
      like: LikeStateData
    }
  | {
      type: 'commit_react'
      seedKey: string
      mediaId: string
      like: LikeStateData
    }
  | {
      type: 'revert_react'
      mediaId: string
      previous: LikeStateData | undefined
    }
  | { type: 'comment_added'; seedKey: string; mediaId: string }
  | { type: 'open_sheet'; mediaId: string; mode: 'desktop' | 'mobile' }
  | { type: 'close_sheet' }

export function buildMediaSeedKey(items: readonly MediaItem[]): string {
  return items
    .map(
      (item) =>
        `${item.id}:${String(item.counts.likes)}:${String(item.counts.comments)}:${item.myReaction ?? 'none'}`,
    )
    .join('|')
}

export function createInitialMemoryDetailMediaState(seedKey: string): MemoryDetailMediaState {
  return {
    seedKey,
    likeOverrides: {},
    commentDeltas: {},
    reactingIds: [],
    quickSheet: null,
  }
}

export function applyMemoryMediaOverrides(
  items: readonly MediaItem[],
  likeOverrides: Record<string, LikeStateData>,
  commentDeltas: Record<string, number>,
): MediaItem[] {
  return items.map((item) => {
    const likeOverride = likeOverrides[item.id]
    const commentDelta = commentDeltas[item.id] ?? 0
    if (likeOverride === undefined && commentDelta === 0) {
      return item
    }
    return {
      ...item,
      ...(likeOverride !== undefined
        ? {
            likedByMe: likeOverride.likedByMe,
            myReaction: likeOverride.myReaction,
            reactionCounts: likeOverride.reactionCounts,
          }
        : {}),
      counts: {
        comments: Math.max(0, item.counts.comments + commentDelta),
        likes: likeOverride !== undefined ? likeOverride.likeCount : item.counts.likes,
      },
    }
  })
}

function syncOverrides(
  state: MemoryDetailMediaState,
  seedKey: string,
): Pick<MemoryDetailMediaState, 'seedKey' | 'likeOverrides' | 'commentDeltas'> {
  if (state.seedKey === seedKey) {
    return {
      seedKey: state.seedKey,
      likeOverrides: state.likeOverrides,
      commentDeltas: state.commentDeltas,
    }
  }
  return {
    seedKey,
    likeOverrides: {},
    commentDeltas: {},
  }
}

export function memoryDetailMediaReducer(
  state: MemoryDetailMediaState,
  action: MemoryDetailMediaAction,
): MemoryDetailMediaState {
  switch (action.type) {
    case 'optimistic_react': {
      const base = syncOverrides(state, action.seedKey)
      return {
        ...state,
        ...base,
        likeOverrides: {
          ...base.likeOverrides,
          [action.mediaId]: action.like,
        },
        reactingIds: state.reactingIds.includes(action.mediaId)
          ? state.reactingIds
          : [...state.reactingIds, action.mediaId],
      }
    }
    case 'commit_react': {
      const base = syncOverrides(state, action.seedKey)
      return {
        ...state,
        ...base,
        likeOverrides: {
          ...base.likeOverrides,
          [action.mediaId]: action.like,
        },
        reactingIds: state.reactingIds.filter((id) => id !== action.mediaId),
      }
    }
    case 'revert_react': {
      const nextOverrides = { ...state.likeOverrides }
      if (action.previous === undefined) {
        delete nextOverrides[action.mediaId]
      } else {
        nextOverrides[action.mediaId] = action.previous
      }
      return {
        ...state,
        likeOverrides: nextOverrides,
        reactingIds: state.reactingIds.filter((id) => id !== action.mediaId),
      }
    }
    case 'comment_added': {
      const base = syncOverrides(state, action.seedKey)
      return {
        ...state,
        ...base,
        commentDeltas: {
          ...base.commentDeltas,
          [action.mediaId]: (base.commentDeltas[action.mediaId] ?? 0) + 1,
        },
      }
    }
    case 'open_sheet':
      return {
        ...state,
        quickSheet: { mediaId: action.mediaId, mode: action.mode },
      }
    case 'close_sheet':
      return {
        ...state,
        quickSheet: null,
      }
  }
}
