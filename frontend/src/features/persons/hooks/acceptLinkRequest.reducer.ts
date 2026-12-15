import type { LinkRequestDetail } from '@/features/persons/types'

export type AcceptMode = 'existing' | 'new'

export type CandidateOption = {
  readonly personId: string
  readonly displayName: string
  readonly relationship: string | null
  readonly avatarUrl: string | null
  readonly matchesName: boolean
}

export type AcceptLinkRequestState = {
  loading: boolean
  loadError: string | null
  detail: LinkRequestDetail | null
  mode: AcceptMode
  selectedPersonId: string | null
  searchQuery: string
  searchResults: CandidateOption[] | null
  searching: boolean
  nickname: string
  relationship: string
  submitting: boolean
}

export type AcceptLinkRequestAction =
  | { type: 'load_start' }
  | { type: 'load_success'; detail: LinkRequestDetail }
  | { type: 'load_error'; message: string }
  | { type: 'set_mode'; mode: AcceptMode }
  | { type: 'select_person'; personId: string }
  | { type: 'set_search_query'; query: string }
  | { type: 'search_start' }
  | { type: 'search_success'; results: CandidateOption[] }
  | { type: 'search_done' }
  | { type: 'set_nickname'; value: string }
  | { type: 'set_relationship'; value: string }
  | { type: 'set_submitting'; submitting: boolean }

export const INITIAL_ACCEPT_STATE: AcceptLinkRequestState = {
  loading: true,
  loadError: null,
  detail: null,
  mode: 'new',
  selectedPersonId: null,
  searchQuery: '',
  searchResults: null,
  searching: false,
  nickname: '',
  relationship: '',
  submitting: false,
}

export function acceptLinkRequestReducer(
  state: AcceptLinkRequestState,
  action: AcceptLinkRequestAction,
): AcceptLinkRequestState {
  switch (action.type) {
    case 'load_start':
      return { ...INITIAL_ACCEPT_STATE, loading: true }
    case 'load_success': {
      const hasSuggestions = action.detail.suggestions.length > 0
      const firstMatch = action.detail.suggestions.find((item) => item.matchesName)
      return {
        ...state,
        loading: false,
        loadError: null,
        detail: action.detail,
        mode: hasSuggestions ? 'existing' : 'new',
        selectedPersonId: firstMatch?.personId ?? action.detail.suggestions[0]?.personId ?? null,
      }
    }
    case 'load_error':
      return { ...state, loading: false, loadError: action.message }
    case 'set_mode':
      return { ...state, mode: action.mode }
    case 'select_person':
      return { ...state, mode: 'existing', selectedPersonId: action.personId }
    case 'set_search_query':
      return {
        ...state,
        searchQuery: action.query,
        ...(action.query.trim() === '' ? { searchResults: null, searching: false } : {}),
      }
    case 'search_start':
      return { ...state, searching: true }
    case 'search_success':
      return { ...state, searching: false, searchResults: action.results }
    case 'search_done':
      return { ...state, searching: false }
    case 'set_nickname':
      return { ...state, nickname: action.value }
    case 'set_relationship':
      return { ...state, relationship: action.value }
    case 'set_submitting':
      return { ...state, submitting: action.submitting }
  }
}
