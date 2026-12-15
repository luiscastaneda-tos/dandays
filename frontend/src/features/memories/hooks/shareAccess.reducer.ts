import type { DirectGrantItem, InheritedGrantItem, ShareCandidate } from '@/features/memories/types'

export type ShareAccessState = {
  loading: boolean
  saving: boolean
  error: string | null
  inheritsAccess: boolean
  parent: { id: string; name: string } | null
  direct: DirectGrantItem[]
  inherited: InheritedGrantItem[]
  showInherited: boolean
  dirty: boolean
  confirmDiscard: boolean
}

export type ShareAccessAction =
  | { type: 'load_start' }
  | {
      type: 'load_success'
      inheritsAccess: boolean
      parent: { id: string; name: string } | null
      direct: DirectGrantItem[]
      inherited: InheritedGrantItem[]
    }
  | { type: 'load_error'; message: string }
  | { type: 'set_inherits'; value: boolean }
  | { type: 'add_candidate'; candidate: ShareCandidate }
  | { type: 'remove_direct'; targetType: 'person' | 'tag'; targetId: string }
  | { type: 'set_level'; personId: string; level: 'comment' | 'contribute' }
  | { type: 'toggle_inherited' }
  | { type: 'save_start' }
  | { type: 'save_error'; message: string }
  | { type: 'save_done' }
  | { type: 'set_confirm_discard'; open: boolean }

export const INITIAL_SHARE_ACCESS_STATE: ShareAccessState = {
  loading: true,
  saving: false,
  error: null,
  inheritsAccess: true,
  parent: null,
  direct: [],
  inherited: [],
  showInherited: false,
  dirty: false,
  confirmDiscard: false,
}

export function shareAccessReducer(
  state: ShareAccessState,
  action: ShareAccessAction,
): ShareAccessState {
  switch (action.type) {
    case 'load_start':
      return { ...state, loading: true, error: null }
    case 'load_success':
      return {
        ...state,
        loading: false,
        error: null,
        inheritsAccess: action.inheritsAccess,
        parent: action.parent,
        direct: action.direct,
        inherited: action.inherited,
        dirty: false,
      }
    case 'load_error':
      return { ...state, loading: false, error: action.message }
    case 'set_inherits':
      return { ...state, inheritsAccess: action.value, dirty: true, error: null }
    case 'add_candidate': {
      const exists = state.direct.some(
        (item) =>
          item.target.type === action.candidate.type && item.target.id === action.candidate.id,
      )
      if (exists) {
        return state
      }
      const nextItem: DirectGrantItem = {
        target: action.candidate,
        level: 'comment',
      }
      return {
        ...state,
        direct: [...state.direct, nextItem],
        dirty: true,
        error: null,
      }
    }
    case 'remove_direct':
      return {
        ...state,
        direct: state.direct.filter(
          (item) => !(item.target.type === action.targetType && item.target.id === action.targetId),
        ),
        dirty: true,
        error: null,
      }
    case 'set_level':
      return {
        ...state,
        direct: state.direct.map((item) =>
          item.target.type === 'person' && item.target.id === action.personId
            ? { ...item, level: action.level }
            : item,
        ),
        dirty: true,
        error: null,
      }
    case 'toggle_inherited':
      return { ...state, showInherited: !state.showInherited }
    case 'save_start':
      return { ...state, saving: true, error: null }
    case 'save_error':
      return { ...state, saving: false, error: action.message }
    case 'save_done':
      return { ...state, saving: false, dirty: false }
    case 'set_confirm_discard':
      return { ...state, confirmDiscard: action.open }
  }
}
