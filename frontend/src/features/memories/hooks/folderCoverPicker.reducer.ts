import type { CoverOptionItem } from '@/features/memories/types'

export type FolderCoverPickerState = {
  items: CoverOptionItem[]
  nextCursor: string | null
  loadingInitial: boolean
  loadingMore: boolean
  selectedMediaId: string | null
  saving: boolean
  error: string | null
}

export type FolderCoverPickerAction =
  | { type: 'load_start' }
  | { type: 'load_success'; items: CoverOptionItem[]; nextCursor: string | null }
  | { type: 'load_error'; message: string }
  | { type: 'load_more_start' }
  | { type: 'load_more_success'; items: CoverOptionItem[]; nextCursor: string | null }
  | { type: 'load_more_error'; message: string }
  | { type: 'select'; mediaId: string | null }
  | { type: 'save_start' }
  | { type: 'save_error'; message: string }
  | { type: 'save_done' }

export function createInitialCoverPickerState(
  initialMediaId: string | null,
): FolderCoverPickerState {
  return {
    items: [],
    nextCursor: null,
    loadingInitial: true,
    loadingMore: false,
    selectedMediaId: initialMediaId,
    saving: false,
    error: null,
  }
}

export function folderCoverPickerReducer(
  state: FolderCoverPickerState,
  action: FolderCoverPickerAction,
): FolderCoverPickerState {
  switch (action.type) {
    case 'load_start':
      return { ...state, loadingInitial: true, error: null }
    case 'load_success':
      return {
        ...state,
        loadingInitial: false,
        items: action.items,
        nextCursor: action.nextCursor,
        error: null,
      }
    case 'load_error':
      return { ...state, loadingInitial: false, error: action.message }
    case 'load_more_start':
      return { ...state, loadingMore: true, error: null }
    case 'load_more_success':
      return {
        ...state,
        loadingMore: false,
        items: [...state.items, ...action.items],
        nextCursor: action.nextCursor,
      }
    case 'load_more_error':
      return { ...state, loadingMore: false, error: action.message }
    case 'select':
      return { ...state, selectedMediaId: action.mediaId, error: null }
    case 'save_start':
      return { ...state, saving: true, error: null }
    case 'save_error':
      return { ...state, saving: false, error: action.message }
    case 'save_done':
      return { ...state, saving: false }
  }
}
