import type { MemorySummary } from '@/features/memories/types'

export type FolderDetailPagedState = {
  seedKey: string
  extra: MemorySummary[]
  nextCursor: string | null
  loadingMore: boolean
}

export type FolderDetailPagedAction =
  | { type: 'load_start' }
  | { type: 'load_success'; items: MemorySummary[]; nextCursor: string | null }
  | { type: 'load_error' }
  | { type: 'reset'; seedKey: string; nextCursor: string | null }

export function folderDetailPagedReducer(
  state: FolderDetailPagedState,
  action: FolderDetailPagedAction,
): FolderDetailPagedState {
  switch (action.type) {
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
    case 'reset':
      return {
        seedKey: action.seedKey,
        extra: [],
        nextCursor: action.nextCursor,
        loadingMore: false,
      }
  }
}
