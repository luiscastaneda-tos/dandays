import type { FieldErrors } from '@/lib/action-result'

export type RecoveryStatus = 'idle' | 'sending' | 'sent' | 'error'

export type ChangePasswordState = {
  currentPassword: string
  confirmation: string
  submitting: boolean
  saved: boolean
  formError: string | null
  fieldErrors: FieldErrors | null
  recoveryStatus: RecoveryStatus
  recoveryMessage: string | null
}

export type ChangePasswordAction =
  | { type: 'reset' }
  | { type: 'set_current'; value: string }
  | { type: 'set_confirmation'; value: string }
  | { type: 'clear_password_errors' }
  | { type: 'submit_start' }
  | { type: 'submit_success' }
  | { type: 'submit_error'; error: string; fieldErrors: FieldErrors | null }
  | { type: 'recovery_start' }
  | { type: 'recovery_sent'; message: string }
  | { type: 'recovery_error'; message: string }

export const INITIAL_CHANGE_PASSWORD_STATE: ChangePasswordState = {
  currentPassword: '',
  confirmation: '',
  submitting: false,
  saved: false,
  formError: null,
  fieldErrors: null,
  recoveryStatus: 'idle',
  recoveryMessage: null,
}

function omitFieldError(fieldErrors: FieldErrors | null, field: string): FieldErrors | null {
  if (fieldErrors === null || fieldErrors[field] === undefined) {
    return fieldErrors
  }
  const next: FieldErrors = { ...fieldErrors }
  delete next[field]
  return Object.keys(next).length === 0 ? null : next
}

export function changePasswordReducer(
  state: ChangePasswordState,
  action: ChangePasswordAction,
): ChangePasswordState {
  switch (action.type) {
    case 'reset':
      return INITIAL_CHANGE_PASSWORD_STATE
    case 'set_current':
      return {
        ...state,
        currentPassword: action.value,
        formError: null,
        fieldErrors: omitFieldError(state.fieldErrors, 'currentPassword'),
      }
    case 'set_confirmation':
      return {
        ...state,
        confirmation: action.value,
        formError: null,
        fieldErrors: omitFieldError(state.fieldErrors, 'confirmation'),
      }
    case 'clear_password_errors':
      return {
        ...state,
        formError: null,
        fieldErrors: omitFieldError(state.fieldErrors, 'password'),
      }
    case 'submit_start':
      return { ...state, submitting: true, formError: null, fieldErrors: null }
    case 'submit_success':
      return { ...state, submitting: false, saved: true, formError: null, fieldErrors: null }
    case 'submit_error':
      return {
        ...state,
        submitting: false,
        formError: action.fieldErrors === null ? action.error : null,
        fieldErrors: action.fieldErrors,
      }
    case 'recovery_start':
      return { ...state, recoveryStatus: 'sending', recoveryMessage: null }
    case 'recovery_sent':
      return { ...state, recoveryStatus: 'sent', recoveryMessage: action.message }
    case 'recovery_error':
      return { ...state, recoveryStatus: 'error', recoveryMessage: action.message }
  }
}
