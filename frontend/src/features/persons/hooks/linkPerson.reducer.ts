import type { UserSearchHit } from '@/features/persons/types'

export type LinkPersonState = {
  query: string
  lastQuery: string
  items: UserSearchHit[]
  error: string | null
  searching: boolean
  selectedUser: UserSearchHit | null
  sending: boolean
}

export type LinkPersonAction =
  | { type: 'set_query'; query: string }
  | { type: 'search_start' }
  | { type: 'search_success'; query: string; items: UserSearchHit[] }
  | { type: 'search_error'; query: string; error: string }
  | { type: 'select_user'; user: UserSearchHit }
  | { type: 'set_sending'; sending: boolean }

export const INITIAL_LINK_PERSON_STATE: LinkPersonState = {
  query: '',
  lastQuery: '',
  items: [],
  error: null,
  searching: false,
  selectedUser: null,
  sending: false,
}

export function linkPersonReducer(
  state: LinkPersonState,
  action: LinkPersonAction,
): LinkPersonState {
  switch (action.type) {
    case 'set_query':
      return { ...state, query: action.query, selectedUser: null }
    case 'search_start':
      return { ...state, searching: true, error: null }
    case 'search_success':
      return {
        ...state,
        searching: false,
        lastQuery: action.query,
        items: action.items,
        error: null,
      }
    case 'search_error':
      return {
        ...state,
        searching: false,
        lastQuery: action.query,
        items: [],
        error: action.error,
      }
    case 'select_user':
      return { ...state, selectedUser: action.user }
    case 'set_sending':
      return { ...state, sending: action.sending }
  }
}
