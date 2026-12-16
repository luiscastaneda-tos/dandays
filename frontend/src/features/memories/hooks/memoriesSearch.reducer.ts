import type { SearchResponseData, SearchScope } from '@/features/memories/types'

export type MemoriesSearchState = {
  activeQuery: string
  activeScope: SearchScope
  status: 'loading' | 'ready' | 'error'
  refining: boolean
  loadingMore: boolean
  data: SearchResponseData | null
}

export type MemoriesSearchAction =
  | { type: 'search_start'; query: string; scope: SearchScope }
  | { type: 'search_success'; query: string; scope: SearchScope; data: SearchResponseData }
  | { type: 'search_error'; query: string; scope: SearchScope }
  | { type: 'load_more_start' }
  | {
      type: 'load_more_success'
      query: string
      scope: SearchScope
      items: SearchResponseData['memories']['items']
      nextCursor: string | null
    }
  | { type: 'load_more_error' }

export function createInitialMemoriesSearchState(params: {
  query: string
  scope: SearchScope
  initialStatus: 'ok' | 'error'
  initialData: SearchResponseData | null
}): MemoriesSearchState {
  return {
    activeQuery: params.query,
    activeScope: params.scope,
    status: params.initialStatus === 'ok' ? 'ready' : 'error',
    refining: false,
    loadingMore: false,
    data: params.initialData,
  }
}

export function memoriesSearchReducer(
  state: MemoriesSearchState,
  action: MemoriesSearchAction,
): MemoriesSearchState {
  switch (action.type) {
    case 'search_start':
      return {
        ...state,
        activeQuery: action.query,
        activeScope: action.scope,
        status: state.data === null ? 'loading' : state.status,
        refining: state.data !== null,
        loadingMore: false,
      }
    case 'search_success':
      if (action.query !== state.activeQuery || action.scope !== state.activeScope) {
        return state
      }
      return {
        ...state,
        status: 'ready',
        refining: false,
        loadingMore: false,
        data: action.data,
      }
    case 'search_error':
      if (action.query !== state.activeQuery || action.scope !== state.activeScope) {
        return state
      }
      return {
        ...state,
        status: 'error',
        refining: false,
        loadingMore: false,
      }
    case 'load_more_start':
      return { ...state, loadingMore: true }
    case 'load_more_success':
      if (
        action.query !== state.activeQuery ||
        action.scope !== state.activeScope ||
        state.data === null
      ) {
        return { ...state, loadingMore: false }
      }
      return {
        ...state,
        loadingMore: false,
        data: {
          ...state.data,
          memories: {
            items: [...state.data.memories.items, ...action.items],
            nextCursor: action.nextCursor,
          },
        },
      }
    case 'load_more_error':
      return { ...state, loadingMore: false }
  }
}
