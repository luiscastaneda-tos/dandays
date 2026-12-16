import type { InvitablePersonItem } from '@/features/membership/types'

export type InviteFamilyModalState = {
  loading: boolean
  loadError: string | null
  items: InvitablePersonItem[]
  search: string
  selectedPersonId: string | null
  submitting: boolean
  submitError: string | null
}

export type InviteFamilyModalAction =
  | { type: 'reset' }
  | { type: 'load_start' }
  | { type: 'load_success'; items: InvitablePersonItem[] }
  | { type: 'load_error'; message: string }
  | { type: 'set_search'; value: string }
  | { type: 'select_person'; personId: string }
  | { type: 'submit_start' }
  | { type: 'submit_error'; message: string }
  | { type: 'submit_done' }

export const INITIAL_INVITE_FAMILY_STATE: InviteFamilyModalState = {
  loading: false,
  loadError: null,
  items: [],
  search: '',
  selectedPersonId: null,
  submitting: false,
  submitError: null,
}

export function inviteFamilyModalReducer(
  state: InviteFamilyModalState,
  action: InviteFamilyModalAction,
): InviteFamilyModalState {
  switch (action.type) {
    case 'reset':
      return INITIAL_INVITE_FAMILY_STATE
    case 'load_start':
      return {
        ...state,
        loading: true,
        loadError: null,
        submitError: null,
      }
    case 'load_success':
      return {
        ...state,
        loading: false,
        loadError: null,
        items: action.items,
        selectedPersonId: action.items.some(
          (item) => item.personId === state.selectedPersonId && item.status === 'available',
        )
          ? state.selectedPersonId
          : null,
      }
    case 'load_error':
      return {
        ...state,
        loading: false,
        loadError: action.message,
      }
    case 'set_search':
      return { ...state, search: action.value }
    case 'select_person':
      return { ...state, selectedPersonId: action.personId, submitError: null }
    case 'submit_start':
      return { ...state, submitting: true, submitError: null }
    case 'submit_error':
      return { ...state, submitting: false, submitError: action.message }
    case 'submit_done':
      return { ...state, submitting: false }
  }
}
