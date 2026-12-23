import type { MediaFilter, MediaGrouping } from '@/features/memories/media-gallery'
import type { LikeStateData, MediaItem } from '@/features/memories/types'

export type QuickSheetTarget = {
  mediaId: string
  mode: 'desktop' | 'mobile'
} | null

export type MediaGalleryState = {
  seedKey: string
  extra: MediaItem[]
  removedIds: string[]
  likeOverrides: Record<string, LikeStateData>
  commentDeltas: Record<string, number>
  reactingIds: string[]
  quickSheet: QuickSheetTarget
  nextCursor: string | null
  loadingMore: boolean
  filter: MediaFilter
  grouping: MediaGrouping
  selecting: boolean
  selectedIds: string[]
  busy: null | 'delete' | 'cover'
}

export type MediaGalleryAction =
  | { type: 'reset'; seedKey: string; nextCursor: string | null }
  | { type: 'load_start' }
  | { type: 'load_success'; items: MediaItem[]; nextCursor: string | null }
  | { type: 'load_error' }
  | { type: 'set_filter'; filter: MediaFilter }
  | { type: 'set_grouping'; grouping: MediaGrouping }
  | { type: 'start_selecting' }
  | { type: 'stop_selecting' }
  | { type: 'toggle_selected'; mediaId: string }
  | { type: 'busy_start'; busy: 'delete' | 'cover' }
  | { type: 'busy_end' }
  | { type: 'removed'; mediaIds: string[] }
  | { type: 'update_like'; mediaId: string; like: LikeStateData }
  | { type: 'optimistic_react'; mediaId: string; like: LikeStateData }
  | { type: 'commit_react'; mediaId: string; like: LikeStateData }
  | { type: 'revert_react'; mediaId: string; previous: LikeStateData | undefined }
  | { type: 'adjust_comment_count'; mediaId: string; delta: number }
  | { type: 'open_quick_sheet'; mediaId: string; mode: 'desktop' | 'mobile' }
  | { type: 'close_quick_sheet' }

export function createInitialMediaGalleryState(
  seedKey: string,
  nextCursor: string | null,
): MediaGalleryState {
  return {
    seedKey,
    extra: [],
    removedIds: [],
    likeOverrides: {},
    commentDeltas: {},
    reactingIds: [],
    quickSheet: null,
    nextCursor,
    loadingMore: false,
    filter: 'all',
    grouping: 'uploader',
    selecting: false,
    selectedIds: [],
    busy: null,
  }
}

export function applyMediaLikeOverrides(
  items: readonly MediaItem[],
  likeOverrides: Record<string, LikeStateData>,
  commentDeltas: Record<string, number> = {},
): MediaItem[] {
  return items.map((item) => {
    const override = likeOverrides[item.id]
    const commentDelta = commentDeltas[item.id] ?? 0
    if (override === undefined && commentDelta === 0) {
      return item
    }
    return {
      ...item,
      ...(override !== undefined
        ? {
            likedByMe: override.likedByMe,
            myReaction: override.myReaction,
            reactionCounts: override.reactionCounts,
          }
        : {}),
      counts: {
        comments: Math.max(0, item.counts.comments + commentDelta),
        likes: override !== undefined ? override.likeCount : item.counts.likes,
      },
    }
  })
}

export function mediaGalleryReducer(
  state: MediaGalleryState,
  action: MediaGalleryAction,
): MediaGalleryState {
  switch (action.type) {
    case 'reset':
      return {
        ...state,
        seedKey: action.seedKey,
        extra: [],
        removedIds: [],
        likeOverrides: {},
        commentDeltas: {},
        reactingIds: [],
        quickSheet: null,
        nextCursor: action.nextCursor,
        loadingMore: false,
      }
    case 'load_start':
      return { ...state, loadingMore: true }
    case 'load_success':
      return {
        ...state,
        loadingMore: false,
        extra: [...state.extra, ...action.items],
        nextCursor: action.nextCursor,
      }
    case 'load_error':
      return { ...state, loadingMore: false }
    case 'set_filter':
      return { ...state, filter: action.filter, selectedIds: [] }
    case 'set_grouping':
      return { ...state, grouping: action.grouping }
    case 'start_selecting':
      return { ...state, selecting: true, selectedIds: [], quickSheet: null }
    case 'stop_selecting':
      return { ...state, selecting: false, selectedIds: [] }
    case 'toggle_selected':
      return {
        ...state,
        selectedIds: state.selectedIds.includes(action.mediaId)
          ? state.selectedIds.filter((id) => id !== action.mediaId)
          : [...state.selectedIds, action.mediaId],
      }
    case 'busy_start':
      return { ...state, busy: action.busy }
    case 'busy_end':
      return { ...state, busy: null }
    case 'removed':
      return {
        ...state,
        removedIds: [...state.removedIds, ...action.mediaIds],
        selectedIds: state.selectedIds.filter((id) => !action.mediaIds.includes(id)),
        quickSheet:
          state.quickSheet !== null && action.mediaIds.includes(state.quickSheet.mediaId)
            ? null
            : state.quickSheet,
      }
    case 'update_like':
      return {
        ...state,
        likeOverrides: {
          ...state.likeOverrides,
          [action.mediaId]: action.like,
        },
      }
    case 'optimistic_react':
      return {
        ...state,
        likeOverrides: {
          ...state.likeOverrides,
          [action.mediaId]: action.like,
        },
        reactingIds: state.reactingIds.includes(action.mediaId)
          ? state.reactingIds
          : [...state.reactingIds, action.mediaId],
      }
    case 'commit_react':
      return {
        ...state,
        likeOverrides: {
          ...state.likeOverrides,
          [action.mediaId]: action.like,
        },
        reactingIds: state.reactingIds.filter((id) => id !== action.mediaId),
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
    case 'adjust_comment_count':
      return {
        ...state,
        commentDeltas: {
          ...state.commentDeltas,
          [action.mediaId]: (state.commentDeltas[action.mediaId] ?? 0) + action.delta,
        },
      }
    case 'open_quick_sheet':
      return {
        ...state,
        quickSheet: { mediaId: action.mediaId, mode: action.mode },
      }
    case 'close_quick_sheet':
      return {
        ...state,
        quickSheet: null,
      }
  }
}
