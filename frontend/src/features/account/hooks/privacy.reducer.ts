import type {
  FindableBy,
  LinkRequestsPolicy,
  PrivacyCardKey,
  PrivacySettings,
} from '@/features/account/types'

export type PrivacyState = {
  confirmed: PrivacySettings
  displayed: PrivacySettings
  saving: Record<PrivacyCardKey, boolean>
  errors: Record<PrivacyCardKey, string | null>
  confirmPauseOpen: boolean
}

export type PrivacyAction =
  | { type: 'open_pause_confirm' }
  | { type: 'close_pause_confirm' }
  | { type: 'start_findable'; value: FindableBy }
  | { type: 'start_link_requests'; value: LinkRequestsPolicy }
  | { type: 'start_show_network'; value: boolean }
  | { type: 'save_success'; card: PrivacyCardKey; server: PrivacySettings }
  | { type: 'save_error'; card: PrivacyCardKey; message: string }

export function createInitialPrivacyState(initial: PrivacySettings): PrivacyState {
  return {
    confirmed: initial,
    displayed: initial,
    saving: { findableBy: false, linkRequests: false, showNetwork: false },
    errors: { findableBy: null, linkRequests: null, showNetwork: null },
    confirmPauseOpen: false,
  }
}

export function privacyReducer(state: PrivacyState, action: PrivacyAction): PrivacyState {
  switch (action.type) {
    case 'open_pause_confirm':
      return { ...state, confirmPauseOpen: true }
    case 'close_pause_confirm':
      return { ...state, confirmPauseOpen: false }
    case 'start_findable':
      return {
        ...state,
        displayed: { ...state.displayed, findableBy: action.value },
        saving: { ...state.saving, findableBy: true },
        errors: { ...state.errors, findableBy: null },
      }
    case 'start_link_requests':
      return {
        ...state,
        confirmPauseOpen: false,
        displayed: { ...state.displayed, linkRequests: action.value },
        saving: { ...state.saving, linkRequests: true },
        errors: { ...state.errors, linkRequests: null },
      }
    case 'start_show_network':
      return {
        ...state,
        displayed: { ...state.displayed, showNetwork: action.value },
        saving: { ...state.saving, showNetwork: true },
        errors: { ...state.errors, showNetwork: null },
      }
    case 'save_success': {
      const nextConfirmed: PrivacySettings = {
        ...state.confirmed,
        pendingIncomingRequests: action.server.pendingIncomingRequests,
        ...(action.card === 'findableBy' ? { findableBy: action.server.findableBy } : {}),
        ...(action.card === 'linkRequests' ? { linkRequests: action.server.linkRequests } : {}),
        ...(action.card === 'showNetwork' ? { showNetwork: action.server.showNetwork } : {}),
      }
      const nextDisplayed: PrivacySettings = {
        ...state.displayed,
        pendingIncomingRequests: action.server.pendingIncomingRequests,
        ...(action.card === 'findableBy' ? { findableBy: action.server.findableBy } : {}),
        ...(action.card === 'linkRequests' ? { linkRequests: action.server.linkRequests } : {}),
        ...(action.card === 'showNetwork' ? { showNetwork: action.server.showNetwork } : {}),
      }
      return {
        ...state,
        confirmed: nextConfirmed,
        displayed: nextDisplayed,
        saving: { ...state.saving, [action.card]: false },
        errors: { ...state.errors, [action.card]: null },
      }
    }
    case 'save_error': {
      const rolledBackDisplayed: PrivacySettings = {
        ...state.displayed,
        ...(action.card === 'findableBy' ? { findableBy: state.confirmed.findableBy } : {}),
        ...(action.card === 'linkRequests' ? { linkRequests: state.confirmed.linkRequests } : {}),
        ...(action.card === 'showNetwork' ? { showNetwork: state.confirmed.showNetwork } : {}),
      }
      return {
        ...state,
        displayed: rolledBackDisplayed,
        saving: { ...state.saving, [action.card]: false },
        errors: { ...state.errors, [action.card]: action.message },
      }
    }
  }
}
