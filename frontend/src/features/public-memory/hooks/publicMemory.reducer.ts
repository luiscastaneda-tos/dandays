import type { PublicMemoryMediaItem, PublicMemoryResponse } from '@/features/public-memory/types'

export type MediaPageEntry = {
  cursor: string | undefined
  items: PublicMemoryMediaItem[]
}

export type PublicMemoryViewState = {
  pages: MediaPageEntry[]
  total: number
  nextCursor: string | null
  loadingMore: boolean
  loadMoreError: boolean
  refreshingPages: number[]
  refreshedPages: number[]
  erroredInFlightByPage: Record<number, Record<string, string>>
  failedMediaIds: string[]
  activeMediaId: string | null
}

export type PublicMemoryViewAction =
  | { type: 'load_more_start' }
  | { type: 'load_more_success'; cursor: string | undefined; data: PublicMemoryResponse }
  | { type: 'load_more_error' }
  | { type: 'refresh_page_start'; pageIndex: number; mediaId: string; url: string }
  | { type: 'queue_error_during_refresh'; pageIndex: number; mediaId: string; url: string }
  | { type: 'refresh_page_success'; pageIndex: number; items: PublicMemoryMediaItem[] }
  | { type: 'refresh_page_error'; pageIndex: number }
  | { type: 'mark_media_failed'; mediaId: string }
  | { type: 'open_lightbox'; mediaId: string }
  | { type: 'close_lightbox' }
  | { type: 'sync_lightbox'; mediaId: string | null }

export function createInitialPublicMemoryViewState(params: {
  initialData: PublicMemoryResponse
  initialPhotoId: string | null
}): PublicMemoryViewState {
  return {
    pages: [{ cursor: undefined, items: params.initialData.media.items }],
    total: params.initialData.media.total,
    nextCursor: params.initialData.media.nextCursor,
    loadingMore: false,
    loadMoreError: false,
    refreshingPages: [],
    refreshedPages: [],
    erroredInFlightByPage: {},
    failedMediaIds: [],
    activeMediaId: params.initialPhotoId,
  }
}

function addUnique<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? [...list] : [...list, value]
}

function mergeUnique(list: readonly string[], additions: readonly string[]): string[] {
  const next = [...list]
  for (const id of additions) {
    if (!next.includes(id)) {
      next.push(id)
    }
  }
  return next
}

function withoutPageKey<T>(record: Record<number, T>, pageIndex: number): Record<number, T> {
  const next: Record<number, T> = {}
  for (const [key, value] of Object.entries(record)) {
    if (Number(key) !== pageIndex) {
      next[Number(key)] = value
    }
  }
  return next
}

export function publicMemoryViewReducer(
  state: PublicMemoryViewState,
  action: PublicMemoryViewAction,
): PublicMemoryViewState {
  switch (action.type) {
    case 'load_more_start':
      return { ...state, loadingMore: true, loadMoreError: false }
    case 'load_more_success':
      return {
        ...state,
        pages: [...state.pages, { cursor: action.cursor, items: action.data.media.items }],
        total: action.data.media.total,
        nextCursor: action.data.media.nextCursor,
        loadingMore: false,
        loadMoreError: false,
      }
    case 'load_more_error':
      return { ...state, loadingMore: false, loadMoreError: true }
    case 'refresh_page_start': {
      const existing = state.erroredInFlightByPage[action.pageIndex] ?? {}
      return {
        ...state,
        refreshingPages: addUnique(state.refreshingPages, action.pageIndex),
        erroredInFlightByPage: {
          ...state.erroredInFlightByPage,
          [action.pageIndex]: { ...existing, [action.mediaId]: action.url },
        },
      }
    }
    case 'queue_error_during_refresh': {
      const existing = state.erroredInFlightByPage[action.pageIndex] ?? {}
      return {
        ...state,
        erroredInFlightByPage: {
          ...state.erroredInFlightByPage,
          [action.pageIndex]: { ...existing, [action.mediaId]: action.url },
        },
      }
    }
    case 'refresh_page_success': {
      const nextPages = state.pages.map((page, index) =>
        index === action.pageIndex ? { ...page, items: action.items } : page,
      )
      const inFlight = state.erroredInFlightByPage[action.pageIndex] ?? {}
      const stillFailingIds: string[] = []
      for (const [mediaId, previousUrl] of Object.entries(inFlight)) {
        const refreshedItem = action.items.find((item) => item.id === mediaId)
        if (refreshedItem === undefined || refreshedItem.url === previousUrl) {
          stillFailingIds.push(mediaId)
        }
      }
      return {
        ...state,
        pages: nextPages,
        refreshingPages: state.refreshingPages.filter((index) => index !== action.pageIndex),
        refreshedPages: addUnique(state.refreshedPages, action.pageIndex),
        erroredInFlightByPage: withoutPageKey(state.erroredInFlightByPage, action.pageIndex),
        failedMediaIds: mergeUnique(state.failedMediaIds, stillFailingIds),
      }
    }
    case 'refresh_page_error': {
      const inFlight = state.erroredInFlightByPage[action.pageIndex] ?? {}
      return {
        ...state,
        refreshingPages: state.refreshingPages.filter((index) => index !== action.pageIndex),
        refreshedPages: addUnique(state.refreshedPages, action.pageIndex),
        erroredInFlightByPage: withoutPageKey(state.erroredInFlightByPage, action.pageIndex),
        failedMediaIds: mergeUnique(state.failedMediaIds, Object.keys(inFlight)),
      }
    }
    case 'mark_media_failed':
      return {
        ...state,
        failedMediaIds: addUnique(state.failedMediaIds, action.mediaId),
      }
    case 'open_lightbox':
      return { ...state, activeMediaId: action.mediaId }
    case 'close_lightbox':
      return { ...state, activeMediaId: null }
    case 'sync_lightbox':
      return { ...state, activeMediaId: action.mediaId }
  }
}
