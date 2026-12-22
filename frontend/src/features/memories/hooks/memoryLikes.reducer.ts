import type { LikePersonItem, ReactionCounts, ReactionKind } from '@/features/memories/types'

export type MemoryLikesState = {
  myReaction: ReactionKind | null
  count: number
  reactionCounts: ReactionCounts
  pickerOpen: boolean
  toggling: boolean
  modalOpen: boolean
  loadingList: boolean
  loadingMore: boolean
  people: LikePersonItem[]
  nextCursor: string | null
}

export type MemoryLikesAction =
  | { type: 'toggle_picker' }
  | { type: 'close_picker' }
  | { type: 'optimistic_react'; nextReaction: ReactionKind | null }
  | {
      type: 'commit_react'
      myReaction: ReactionKind | null
      count: number
      reactionCounts: ReactionCounts
    }
  | {
      type: 'revert_react'
      myReaction: ReactionKind | null
      count: number
      reactionCounts: ReactionCounts
    }
  | { type: 'open_modal' }
  | { type: 'close_modal' }
  | { type: 'list_success'; items: LikePersonItem[]; nextCursor: string | null }
  | { type: 'list_more_start' }
  | { type: 'list_more_success'; items: LikePersonItem[]; nextCursor: string | null }
  | { type: 'list_error' }

function applyOptimisticCounts(
  currentCounts: ReactionCounts,
  prevReaction: ReactionKind | null,
  nextReaction: ReactionKind | null,
): ReactionCounts {
  const next = { ...currentCounts }
  if (prevReaction !== null) {
    next[prevReaction] = Math.max(0, next[prevReaction] - 1)
  }
  if (nextReaction !== null) {
    next[nextReaction] += 1
  }
  return next
}

export function memoryLikesReducer(
  state: MemoryLikesState,
  action: MemoryLikesAction,
): MemoryLikesState {
  switch (action.type) {
    case 'toggle_picker':
      return { ...state, pickerOpen: !state.pickerOpen }
    case 'close_picker':
      return { ...state, pickerOpen: false }
    case 'optimistic_react': {
      const delta =
        state.myReaction === null && action.nextReaction !== null
          ? 1
          : state.myReaction !== null && action.nextReaction === null
            ? -1
            : 0
      return {
        ...state,
        myReaction: action.nextReaction,
        count: Math.max(0, state.count + delta),
        reactionCounts: applyOptimisticCounts(
          state.reactionCounts,
          state.myReaction,
          action.nextReaction,
        ),
        pickerOpen: false,
        toggling: true,
      }
    }
    case 'commit_react':
      return {
        ...state,
        myReaction: action.myReaction,
        count: action.count,
        reactionCounts: action.reactionCounts,
        toggling: false,
      }
    case 'revert_react':
      return {
        ...state,
        myReaction: action.myReaction,
        count: action.count,
        reactionCounts: action.reactionCounts,
        toggling: false,
      }
    case 'open_modal':
      return { ...state, modalOpen: true, loadingList: true, pickerOpen: false }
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
