export type ActiveProfileModal = 'none' | 'edit' | 'link' | 'invite'

export type PersonProfileMobileTab = 'memories' | 'details' | 'relations'

export type PersonProfileState = {
  activeModal: ActiveProfileModal
  uploadingPhoto: boolean
  cancelingLink: boolean
  mobileTab: PersonProfileMobileTab
  relationsCount: number
}

export type PersonProfileAction =
  | { type: 'set_modal'; modal: ActiveProfileModal }
  | { type: 'set_uploading_photo'; uploading: boolean }
  | { type: 'set_canceling_link'; canceling: boolean }
  | { type: 'set_mobile_tab'; tab: PersonProfileMobileTab }
  | { type: 'set_relations_count'; count: number }

export function createInitialPersonProfileState(relationsCount: number): PersonProfileState {
  return {
    activeModal: 'none',
    uploadingPhoto: false,
    cancelingLink: false,
    mobileTab: 'memories',
    relationsCount,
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
    case 'set_relations_count':
      return state.relationsCount === action.count
        ? state
        : { ...state, relationsCount: action.count }
  }
}
