import type { MediaFilter, MediaGrouping } from '@/features/memories/media-gallery'
import type { LikeStateData, MediaItem } from '@/features/memories/types'

export type MediaGalleryState = {
  seedKey: string
  extra: MediaItem[]
  removedIds: string[]
  likeOverrides: Record<string, LikeStateData>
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

export function createInitialMediaGalleryState(
  seedKey: string,
  nextCursor: string | null,
): MediaGalleryState {
  return {
    seedKey,
    extra: [],
    removedIds: [],
    likeOverrides: {},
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
): MediaItem[] {
  return items.map((item) => {
    const override = likeOverrides[item.id]
    if (override === undefined) {
      return item
    }
    return {
      ...item,
      likedByMe: override.likedByMe,
      myReaction: override.myReaction,
      reactionCounts: override.reactionCounts,
      counts: {
        ...item.counts,
        likes: override.likeCount,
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
      return { ...state, selecting: true, selectedIds: [] }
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
      }
    case 'update_like':
      return {
        ...state,
        likeOverrides: {
          ...state.likeOverrides,
          [action.mediaId]: action.like,
        },
      }
  }
}
