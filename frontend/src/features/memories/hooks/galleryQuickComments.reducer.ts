import type { CommentItem } from '@/features/memories/types'

export type GalleryQuickCommentsState = {
  mediaId: string | null
  items: CommentItem[]
  loading: boolean
  error: string | null
  draft: string
  submitting: boolean
}

export type GalleryQuickCommentsAction =
  | { type: 'reset' }
  | { type: 'load_start'; mediaId: string }
  | { type: 'load_success'; mediaId: string; items: CommentItem[] }
  | { type: 'load_error'; mediaId: string; message: string }
  | { type: 'set_draft'; value: string }
  | { type: 'submit_start' }
  | { type: 'submit_success'; item: CommentItem }
  | { type: 'submit_error'; message: string }

export const INITIAL_GALLERY_QUICK_COMMENTS_STATE: GalleryQuickCommentsState = {
  mediaId: null,
  items: [],
  loading: false,
  error: null,
  draft: '',
  submitting: false,
}

export function galleryQuickCommentsReducer(
  state: GalleryQuickCommentsState,
  action: GalleryQuickCommentsAction,
): GalleryQuickCommentsState {
  switch (action.type) {
    case 'reset':
      return INITIAL_GALLERY_QUICK_COMMENTS_STATE
    case 'load_start':
      return {
        mediaId: action.mediaId,
        items: [],
        loading: true,
        error: null,
        draft: '',
        submitting: false,
      }
    case 'load_success':
      if (state.mediaId !== action.mediaId) {
        return state
      }
      return {
        ...state,
        loading: false,
        items: action.items.slice(-2),
        error: null,
      }
    case 'load_error':
      if (state.mediaId !== action.mediaId) {
        return state
      }
      return {
        ...state,
        loading: false,
        error: action.message,
      }
    case 'set_draft':
      return {
        ...state,
        draft: action.value,
      }
    case 'submit_start':
      return {
        ...state,
        submitting: true,
        error: null,
      }
    case 'submit_success':
      return {
        ...state,
        submitting: false,
        draft: '',
        items: [...state.items, action.item].slice(-2),
      }
    case 'submit_error':
      return {
        ...state,
        submitting: false,
        error: action.message,
      }
  }
}
