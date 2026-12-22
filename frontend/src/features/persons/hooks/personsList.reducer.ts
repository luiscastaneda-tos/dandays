import type { PersonItem } from '@/features/persons/types'

export type SearchDraft = {
  baseQuery: string
  value: string
}

export type PagedPersonsState = {
  key: string
  items: PersonItem[]
  nextCursor: string | null
}

export type PersonsActiveModal =
  | { type: 'add' }
  | { type: 'tags' }
  | { type: 'link'; person: PersonItem }
  | { type: 'invite'; person: PersonItem }
  | null

export type PersonsListState = {
  searchDraft: SearchDraft | null
  paged: PagedPersonsState | null
  loadingMore: boolean
  activeModal: PersonsActiveModal
}

export type PersonsListAction =
  | { type: 'set-search-draft'; draft: SearchDraft | null }
  | { type: 'load-more-start' }
  | { type: 'load-more-success'; paged: PagedPersonsState }
  | { type: 'load-more-finish' }
  | { type: 'clear-paged' }
  | { type: 'set-modal'; modal: PersonsActiveModal }

export const initialPersonsListState: PersonsListState = {
  searchDraft: null,
  paged: null,
  loadingMore: false,
  activeModal: null,
}

export function personsListReducer(
  state: PersonsListState,
  action: PersonsListAction,
): PersonsListState {
  switch (action.type) {
    case 'set-search-draft':
      return { ...state, searchDraft: action.draft }
    case 'load-more-start':
      return { ...state, loadingMore: true }
    case 'load-more-success':
      return { ...state, loadingMore: false, paged: action.paged }
    case 'load-more-finish':
      return { ...state, loadingMore: false }
    case 'clear-paged':
      return { ...state, paged: null }
    case 'set-modal':
      return { ...state, activeModal: action.modal }
  }
}
