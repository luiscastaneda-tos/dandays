import type { CommentItem } from '@/features/memories/types'

export type CommentsListState = {
  items: CommentItem[]
  nextCursor: string | null
  loadingInitial: boolean
  loadingMore: boolean
  draft: string
  submitting: boolean
  error: string | null
}

export type CommentsListAction =
  | { type: 'load_start' }
  | { type: 'load_success'; items: CommentItem[]; nextCursor: string | null }
  | { type: 'load_error'; message: string }
  | { type: 'load_more_start' }
  | { type: 'load_more_success'; items: CommentItem[]; nextCursor: string | null }
  | { type: 'load_more_error' }
  | { type: 'set_draft'; value: string }
  | { type: 'optimistic_add'; item: CommentItem }
  | { type: 'confirm_add'; tempId: string; saved: CommentItem }
  | { type: 'revert_add'; tempId: string; draft: string; message: string }
  | { type: 'remove_item'; commentId: string }

export function createInitialCommentsState(initial?: {
  items: CommentItem[]
  nextCursor: string | null
}): CommentsListState {
  return {
    items: initial?.items ?? [],
    nextCursor: initial?.nextCursor ?? null,
    loadingInitial: initial === undefined,
    loadingMore: false,
    draft: '',
    submitting: false,
    error: null,
  }
}

export function commentsListReducer(
  state: CommentsListState,
  action: CommentsListAction,
): CommentsListState {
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
      return { ...state, loadingMore: true }
    case 'load_more_success':
      return {
        ...state,
        loadingMore: false,
        items: [...state.items, ...action.items],
        nextCursor: action.nextCursor,
      }
    case 'load_more_error':
      return { ...state, loadingMore: false }
    case 'set_draft':
      return { ...state, draft: action.value, error: null }
    case 'optimistic_add':
      return {
        ...state,
        items: [...state.items, action.item],
        draft: '',
        submitting: true,
        error: null,
      }
    case 'confirm_add':
      return {
        ...state,
        submitting: false,
        items: state.items.map((item) => (item.id === action.tempId ? action.saved : item)),
      }
    case 'revert_add':
      return {
        ...state,
        submitting: false,
        draft: action.draft,
        error: action.message,
        items: state.items.filter((item) => item.id !== action.tempId),
      }
    case 'remove_item':
      return {
        ...state,
        items: state.items.filter((item) => item.id !== action.commentId),
      }
  }
}
