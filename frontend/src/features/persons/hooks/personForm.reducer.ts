import type { FieldErrors } from '@/lib/action-result'
import { personsCopy } from '@/features/persons/copy'
import type { PersonItem, PersonLifeStatus, TagItem } from '@/features/persons/types'

export type PersonFormTextField =
  'fullName' | 'nickname' | 'relationship' | 'birthday' | 'phone' | 'email'

export type PersonFormStatus = 'idle' | 'submitting' | 'confirm-delete' | 'deleting'

export type PersonFormState = {
  fullName: string
  nickname: string
  relationship: string
  birthday: string
  lifeStatus: PersonLifeStatus
  phone: string
  email: string
  tagIds: string[]
  addedTags: TagItem[]
  selectedFile: File | null
  clearCustomAvatar: boolean
  fieldErrors: FieldErrors
  status: PersonFormStatus
}

export type PersonFormAction =
  | { type: 'set-field'; field: PersonFormTextField; value: string }
  | { type: 'set-life-status'; value: PersonLifeStatus }
  | { type: 'set-tags'; tagIds: string[] }
  | { type: 'add-tag'; tag: TagItem }
  | { type: 'set-file'; file: File | null }
  | { type: 'clear-saved-avatar' }
  | { type: 'set-field-errors'; errors: FieldErrors }
  | { type: 'set-status'; status: PersonFormStatus }

export function createPersonFormState(person: PersonItem | undefined): PersonFormState {
  return {
    fullName: person?.fullName ?? '',
    nickname: person?.nickname ?? '',
    relationship: person?.relationship ?? '',
    birthday: person?.birthday ?? '',
    lifeStatus: person?.lifeStatus ?? 'unknown',
    phone: person?.phone ?? '',
    email: person?.email ?? '',
    tagIds: person === undefined ? [] : person.tags.map((tag) => tag.id),
    addedTags: [],
    selectedFile: null,
    clearCustomAvatar: false,
    fieldErrors: {},
    status: 'idle',
  }
}

export function personFormReducer(
  state: PersonFormState,
  action: PersonFormAction,
): PersonFormState {
  switch (action.type) {
    case 'set-field': {
      const nextErrors: FieldErrors = { ...state.fieldErrors, [action.field]: undefined }
      if (action.field === 'fullName' || action.field === 'nickname') {
        if (nextErrors.fullName?.[0] === personsCopy.validation.fullNameOrNicknameRequired) {
          nextErrors.fullName = undefined
        }
        if (nextErrors.nickname?.[0] === personsCopy.validation.fullNameOrNicknameRequired) {
          nextErrors.nickname = undefined
        }
      }
      return {
        ...state,
        [action.field]: action.value,
        fieldErrors: nextErrors,
      }
    }
    case 'set-life-status':
      return { ...state, lifeStatus: action.value }
    case 'set-tags':
      return { ...state, tagIds: action.tagIds }
    case 'add-tag':
      return {
        ...state,
        addedTags: state.addedTags.some((tag) => tag.id === action.tag.id)
          ? state.addedTags
          : [...state.addedTags, action.tag],
      }
    case 'set-file':
      return {
        ...state,
        selectedFile: action.file,
        clearCustomAvatar: action.file !== null ? false : state.clearCustomAvatar,
        fieldErrors: { ...state.fieldErrors, avatar: undefined },
      }
    case 'clear-saved-avatar':
      return {
        ...state,
        selectedFile: null,
        clearCustomAvatar: true,
        fieldErrors: { ...state.fieldErrors, avatar: undefined },
      }
    case 'set-field-errors':
      return { ...state, fieldErrors: action.errors, status: 'idle' }
    case 'set-status':
      return { ...state, status: action.status }
  }
}
