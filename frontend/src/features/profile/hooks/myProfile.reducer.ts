export type MyProfileState = {
  displayName: string
  username: string
  saving: boolean
  saveError: string | null
  takenUsername: string | null
  refreshNonce: number
  confirmUsernameOpen: boolean
  pendingLeaveHref: string | null
  photoBusy: boolean
  photoError: string | null
  photoMenuOpen: boolean
}

export type MyProfileAction =
  | { type: 'set_display_name'; value: string }
  | { type: 'set_username'; value: string }
  | { type: 'discard'; displayName: string; username: string }
  | { type: 'save_start' }
  | { type: 'save_success'; displayName: string; username: string }
  | { type: 'save_error'; message: string }
  | { type: 'save_username_taken'; username: string }
  | { type: 'set_confirm_username'; open: boolean }
  | { type: 'request_leave'; href: string }
  | { type: 'cancel_leave' }
  | { type: 'photo_start' }
  | { type: 'photo_done' }
  | { type: 'photo_error'; message: string }
  | { type: 'set_photo_menu'; open: boolean }

export function createInitialMyProfileState(displayName: string, username: string): MyProfileState {
  return {
    displayName,
    username,
    saving: false,
    saveError: null,
    takenUsername: null,
    refreshNonce: 0,
    confirmUsernameOpen: false,
    pendingLeaveHref: null,
    photoBusy: false,
    photoError: null,
    photoMenuOpen: false,
  }
}

export function myProfileReducer(state: MyProfileState, action: MyProfileAction): MyProfileState {
  switch (action.type) {
    case 'set_display_name':
      return {
        ...state,
        displayName: action.value,
        saveError: null,
      }
    case 'set_username':
      return {
        ...state,
        username: action.value,
        saveError: null,
        takenUsername: state.takenUsername === action.value ? state.takenUsername : null,
      }
    case 'discard':
      return {
        ...state,
        displayName: action.displayName,
        username: action.username,
        saveError: null,
        takenUsername: null,
        confirmUsernameOpen: false,
      }
    case 'save_start':
      return {
        ...state,
        saving: true,
        saveError: null,
        confirmUsernameOpen: false,
      }
    case 'save_success':
      return {
        ...state,
        saving: false,
        saveError: null,
        takenUsername: null,
        displayName: action.displayName,
        username: action.username,
      }
    case 'save_error':
      return {
        ...state,
        saving: false,
        saveError: action.message,
      }
    case 'save_username_taken':
      return {
        ...state,
        saving: false,
        saveError: null,
        takenUsername: action.username,
        refreshNonce: state.refreshNonce + 1,
      }
    case 'set_confirm_username':
      return {
        ...state,
        confirmUsernameOpen: action.open,
      }
    case 'request_leave':
      return {
        ...state,
        pendingLeaveHref: action.href,
      }
    case 'cancel_leave':
      return {
        ...state,
        pendingLeaveHref: null,
      }
    case 'photo_start':
      return {
        ...state,
        photoBusy: true,
        photoError: null,
        photoMenuOpen: false,
      }
    case 'photo_done':
      return {
        ...state,
        photoBusy: false,
        photoError: null,
      }
    case 'photo_error':
      return {
        ...state,
        photoBusy: false,
        photoError: action.message,
      }
    case 'set_photo_menu':
      return {
        ...state,
        photoMenuOpen: action.open,
      }
  }
}
