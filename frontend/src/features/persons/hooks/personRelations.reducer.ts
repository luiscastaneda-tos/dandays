import type { PersonRelationItem } from '@/features/persons/types'

export type PersonRelationsViewMode = 'list' | 'graph'

export type PersonRelationsModalState =
  | { type: 'add' }
  | { type: 'edit'; relation: PersonRelationItem }
  | { type: 'delete'; relation: PersonRelationItem }
  | null

export type PersonRelationsState = {
  items: PersonRelationItem[]
  viewMode: PersonRelationsViewMode
  modal: PersonRelationsModalState
  pending: boolean
  error: string | null
}

export type PersonRelationsAction =
  | { type: 'sync_items'; items: PersonRelationItem[] }
  | { type: 'set_view_mode'; viewMode: PersonRelationsViewMode }
  | { type: 'open_add' }
  | { type: 'open_edit'; relation: PersonRelationItem }
  | { type: 'open_delete'; relation: PersonRelationItem }
  | { type: 'close_modal' }
  | { type: 'set_pending'; pending: boolean }
  | { type: 'set_error'; error: string | null }
  | { type: 'reload_start' }
  | { type: 'reload_success'; items: PersonRelationItem[] }
  | { type: 'reload_error'; error: string }
  | { type: 'upsert_relation'; relation: PersonRelationItem }
  | { type: 'remove_relation'; relationId: string }

export function createInitialPersonRelationsState(
  items: PersonRelationItem[],
  initialError: string | null = null,
): PersonRelationsState {
  return {
    items,
    viewMode: 'list',
    modal: null,
    pending: false,
    error: initialError,
  }
}

export function personRelationsReducer(
  state: PersonRelationsState,
  action: PersonRelationsAction,
): PersonRelationsState {
  switch (action.type) {
    case 'sync_items':
      return { ...state, items: action.items, error: null }
    case 'set_view_mode':
      return { ...state, viewMode: action.viewMode }
    case 'open_add':
      return { ...state, modal: { type: 'add' } }
    case 'open_edit':
      return { ...state, modal: { type: 'edit', relation: action.relation } }
    case 'open_delete':
      return { ...state, modal: { type: 'delete', relation: action.relation } }
    case 'close_modal':
      return { ...state, modal: null }
    case 'set_pending':
      return { ...state, pending: action.pending }
    case 'set_error':
      return { ...state, error: action.error }
    case 'reload_start':
      return { ...state, pending: true, error: null }
    case 'reload_success':
      return { ...state, pending: false, error: null, items: action.items }
    case 'reload_error':
      return { ...state, pending: false, error: action.error }
    case 'upsert_relation': {
      const exists = state.items.some((item) => item.relationId === action.relation.relationId)
      const nextItems = exists
        ? state.items.map((item) =>
            item.relationId === action.relation.relationId ? action.relation : item,
          )
        : [...state.items, action.relation]
      return {
        ...state,
        items: nextItems,
        modal: null,
        error: null,
      }
    }
    case 'remove_relation':
      return {
        ...state,
        items: state.items.filter((item) => item.relationId !== action.relationId),
        pending: false,
        modal: null,
        error: null,
      }
  }
}
