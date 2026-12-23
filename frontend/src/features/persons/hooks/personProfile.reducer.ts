export type ActiveProfileModal = 'none' | 'edit' | 'link' | 'invite'

export type PersonProfileMobileTab = 'memories' | 'details' | 'relations'

export type PersonProfileDesktopTab = 'memories' | 'network'

export type PersonProfileState = {
  activeModal: ActiveProfileModal
  uploadingPhoto: boolean
  cancelingLink: boolean
  mobileTab: PersonProfileMobileTab
  desktopTab: PersonProfileDesktopTab
}

export type PersonProfileAction =
  | { type: 'set_modal'; modal: ActiveProfileModal }
  | { type: 'set_uploading_photo'; uploading: boolean }
  | { type: 'set_canceling_link'; canceling: boolean }
  | { type: 'set_mobile_tab'; tab: PersonProfileMobileTab }
  | { type: 'set_desktop_tab'; tab: PersonProfileDesktopTab }

export function createInitialPersonProfileState(): PersonProfileState {
  return {
    activeModal: 'none',
    uploadingPhoto: false,
    cancelingLink: false,
    mobileTab: 'memories',
    desktopTab: 'memories',
  }
}

export function personProfileReducer(
  state: PersonProfileState,
  action: PersonProfileAction,
): PersonProfileState {
  switch (action.type) {
    case 'set_modal':
      return { ...state, activeModal: action.modal }
    case 'set_uploading_photo':
      return { ...state, uploadingPhoto: action.uploading }
    case 'set_canceling_link':
      return { ...state, cancelingLink: action.canceling }
    case 'set_mobile_tab':
      return { ...state, mobileTab: action.tab }
    case 'set_desktop_tab':
      return { ...state, desktopTab: action.tab }
  }
}
