import type { LikePersonItem } from '@/features/memories/types'

export type MemoryLikesState = {
  liked: boolean
  count: number
  toggling: boolean
  modalOpen: boolean
  loadingList: boolean
  loadingMore: boolean
  people: LikePersonItem[]
  nextCursor: string | null
}

export type MemoryLikesAction =
  | { type: 'optimistic_toggle'; nextLiked: boolean }
  | { type: 'commit_toggle'; liked: boolean; count: number }
  | { type: 'revert_toggle'; liked: boolean; count: number }
  | { type: 'open_modal' }
  | { type: 'close_modal' }
  | { type: 'list_success'; items: LikePersonItem[]; nextCursor: string | null }
  | { type: 'list_more_start' }
  | { type: 'list_more_success'; items: LikePersonItem[]; nextCursor: string | null }
  | { type: 'list_error' }

export function memoryLikesReducer(
  state: MemoryLikesState,
  action: MemoryLikesAction,
): MemoryLikesState {
  switch (action.type) {
    case 'optimistic_toggle':
      return {
        ...state,
        liked: action.nextLiked,
        count: Math.max(0, state.count + (action.nextLiked ? 1 : -1)),
        toggling: true,
      }
    case 'commit_toggle':
      return { ...state, liked: action.liked, count: action.count, toggling: false }
    case 'revert_toggle':
      return { ...state, liked: action.liked, count: action.count, toggling: false }
    case 'open_modal':
      return { ...state, modalOpen: true, loadingList: true }
    case 'close_modal':
      return { ...state, modalOpen: false }
    case 'list_success':
      return {
        ...state,
        loadingList: false,
        people: action.items,
        nextCursor: action.nextCursor,
      }
    case 'list_more_start':
      return { ...state, loadingMore: true }
    case 'list_more_success':
      return {
        ...state,
        loadingMore: false,
        people: [...state.people, ...action.items],
        nextCursor: action.nextCursor,
      }
    case 'list_error':
      return { ...state, loadingList: false, loadingMore: false }
  }
}
