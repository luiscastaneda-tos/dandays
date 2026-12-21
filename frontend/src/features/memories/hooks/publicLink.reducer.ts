import type { MemoryPublicLink } from '@/features/memories/types'

export type PublicLinkModal = 'enable' | 'disable' | 'rotate' | 'print' | null

export type PublicLinkPendingAction = 'enable' | 'disable' | 'rotate' | null

export type PublicLinkState = {
  loading: boolean
  loadError: string | null
  link: MemoryPublicLink | null
  pendingAction: PublicLinkPendingAction
  modal: PublicLinkModal
  qrDataUrl: string | null
}

export type PublicLinkAction =
  | { type: 'load_start' }
  | { type: 'load_success'; link: MemoryPublicLink | null }
  | { type: 'load_error'; message: string }
  | { type: 'open_modal'; modal: Exclude<PublicLinkModal, null> }
  | { type: 'close_modal' }
  | { type: 'action_start'; action: Exclude<PublicLinkPendingAction, null> }
  | { type: 'enable_success'; link: MemoryPublicLink }
  | { type: 'rotate_success'; link: MemoryPublicLink }
  | { type: 'disable_success' }
  | { type: 'action_error' }
  | { type: 'set_qr_data_url'; url: string | null }

export const INITIAL_PUBLIC_LINK_STATE: PublicLinkState = {
  loading: true,
  loadError: null,
  link: null,
  pendingAction: null,
  modal: null,
  qrDataUrl: null,
}

export function publicLinkReducer(
  state: PublicLinkState,
  action: PublicLinkAction,
): PublicLinkState {
  switch (action.type) {
    case 'load_start':
      return {
        ...state,
        loading: true,
        loadError: null,
      }
    case 'load_success':
      return {
        ...state,
        loading: false,
        loadError: null,
        link: action.link,
        qrDataUrl:
          action.link === null
            ? null
            : action.link.url === state.link?.url
              ? state.qrDataUrl
              : null,
      }
    case 'load_error':
      return {
        ...state,
        loading: false,
        loadError: action.message,
      }
    case 'open_modal':
      return {
        ...state,
        modal: action.modal,
      }
    case 'close_modal':
      if (state.pendingAction !== null) {
        return state
      }
      return {
        ...state,
        modal: null,
      }
    case 'action_start':
      return {
        ...state,
        pendingAction: action.action,
      }
    case 'enable_success':
    case 'rotate_success':
      return {
        ...state,
        pendingAction: null,
        modal: null,
        loadError: null,
        link: action.link,
        qrDataUrl: action.link.url === state.link?.url ? state.qrDataUrl : null,
      }
    case 'disable_success':
      return {
        ...state,
        pendingAction: null,
        modal: null,
        link: null,
        qrDataUrl: null,
      }
    case 'action_error':
      return {
        ...state,
        pendingAction: null,
        modal: null,
      }
    case 'set_qr_data_url':
      return {
        ...state,
        qrDataUrl: action.url,
      }
  }
}
