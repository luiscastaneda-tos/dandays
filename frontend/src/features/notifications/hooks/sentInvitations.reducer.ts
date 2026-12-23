import type {
  SentEmailInvitationItem,
  SentInvitationsData,
  SentLinkRequestItem,
} from '@/features/notifications/types'

export type SentInvitationsState = {
  linkRequests: SentLinkRequestItem[]
  emailInvitations: SentEmailInvitationItem[]
  nextCursor: string | null
  loading: boolean
  loadingMore: boolean
  hasError: boolean
  limitError: string | null
  pendingCancelLink: SentLinkRequestItem | null
  pendingDismissEmail: SentEmailInvitationItem | null
  resendEmailTarget: SentEmailInvitationItem | null
  resendEmailError: string | null
  busyId: string | null
}

export type SentInvitationsAction =
  | { type: 'load_start' }
  | { type: 'load_success'; data: SentInvitationsData }
  | { type: 'load_error' }
  | { type: 'load_more_start' }
  | { type: 'load_more_success'; data: SentInvitationsData }
  | { type: 'load_more_done' }
  | { type: 'open_cancel_link'; item: SentLinkRequestItem }
  | { type: 'close_cancel_link' }
  | { type: 'open_dismiss_email'; item: SentEmailInvitationItem }
  | { type: 'close_dismiss_email' }
  | { type: 'open_resend_modal'; item: SentEmailInvitationItem }
  | { type: 'close_resend_modal' }
  | { type: 'clear_resend_error' }
  | { type: 'action_start'; id: string }
  | { type: 'action_done' }
  | { type: 'link_canceled'; linkRequestId: string }
  | { type: 'email_dismissed'; invitationId: string }
  | { type: 'resend_validation_error'; message: string }
  | { type: 'resend_limit_reached'; message: string }
  | { type: 'resend_success'; data: SentInvitationsData }

export function createInitialSentInvitationsState(
  initial: SentInvitationsData | null | undefined,
): SentInvitationsState {
  if (initial === undefined) {
    return {
      linkRequests: [],
      emailInvitations: [],
      nextCursor: null,
      loading: true,
      loadingMore: false,
      hasError: false,
      limitError: null,
      pendingCancelLink: null,
      pendingDismissEmail: null,
      resendEmailTarget: null,
      resendEmailError: null,
      busyId: null,
    }
  }
  return {
    linkRequests: initial?.linkRequests ?? [],
    emailInvitations: initial?.emailInvitations ?? [],
    nextCursor: initial?.nextCursor ?? null,
    loading: false,
    loadingMore: false,
    hasError: initial === null,
    limitError: null,
    pendingCancelLink: null,
    pendingDismissEmail: null,
    resendEmailTarget: null,
    resendEmailError: null,
    busyId: null,
  }
}

export function sentInvitationsReducer(
  state: SentInvitationsState,
  action: SentInvitationsAction,
): SentInvitationsState {
  switch (action.type) {
    case 'load_start':
      return { ...state, loading: true, hasError: false, limitError: null }
    case 'load_success':
      return {
        ...state,
        linkRequests: action.data.linkRequests,
        emailInvitations: action.data.emailInvitations,
        nextCursor: action.data.nextCursor,
        loading: false,
        hasError: false,
        loadingMore: false,
      }
    case 'load_error':
      return { ...state, loading: false, hasError: true }
    case 'load_more_start':
      return { ...state, loadingMore: true }
    case 'load_more_success':
      return {
        ...state,
        emailInvitations: [...state.emailInvitations, ...action.data.emailInvitations],
        nextCursor: action.data.nextCursor,
        loadingMore: false,
      }
    case 'load_more_done':
      return { ...state, loadingMore: false }
    case 'open_cancel_link':
      return { ...state, pendingCancelLink: action.item }
    case 'close_cancel_link':
      return state.busyId === null ? { ...state, pendingCancelLink: null } : state
    case 'open_dismiss_email':
      return { ...state, pendingDismissEmail: action.item }
    case 'close_dismiss_email':
      return state.busyId === null ? { ...state, pendingDismissEmail: null } : state
    case 'open_resend_modal':
      return {
        ...state,
        resendEmailTarget: action.item,
        resendEmailError: null,
        limitError: null,
      }
    case 'close_resend_modal':
      return state.busyId === null
        ? { ...state, resendEmailTarget: null, resendEmailError: null }
        : state
    case 'clear_resend_error':
      return state.resendEmailError === null ? state : { ...state, resendEmailError: null }
    case 'action_start':
      return { ...state, busyId: action.id, limitError: null, resendEmailError: null }
    case 'action_done':
      return { ...state, busyId: null }
    case 'link_canceled':
      return {
        ...state,
        linkRequests: state.linkRequests.filter((item) => item.id !== action.linkRequestId),
        pendingCancelLink: null,
        busyId: null,
      }
    case 'email_dismissed':
      return {
        ...state,
        emailInvitations: state.emailInvitations.filter((item) => item.id !== action.invitationId),
        pendingDismissEmail: null,
        busyId: null,
      }
    case 'resend_validation_error':
      return { ...state, resendEmailError: action.message, busyId: null }
    case 'resend_limit_reached':
      return {
        ...state,
        limitError: action.message,
        resendEmailTarget: null,
        resendEmailError: null,
        busyId: null,
      }
    case 'resend_success':
      return {
        ...state,
        linkRequests: action.data.linkRequests,
        emailInvitations: action.data.emailInvitations,
        nextCursor: action.data.nextCursor,
        resendEmailTarget: null,
        resendEmailError: null,
        limitError: null,
        busyId: null,
      }
  }
}
