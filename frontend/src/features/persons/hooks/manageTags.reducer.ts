import type { TagItem } from '@/features/persons/types'

export type EditingTagState = {
  id: string
  name: string
  error?: string
  saving: boolean
}

export type DeletingTagState = {
  tag: TagItem
  pending: boolean
}

export type ManageTagsState = {
  createName: string
  createError?: string
  creating: boolean
  editing: EditingTagState | null
  deleting: DeletingTagState | null
}

export type ManageTagsAction =
  | { type: 'set-create-name'; value: string }
  | { type: 'create-start' }
  | { type: 'create-success' }
  | { type: 'create-error'; error?: string }
  | { type: 'edit-start'; tag: TagItem }
  | { type: 'edit-name'; value: string }
  | { type: 'edit-cancel' }
  | { type: 'edit-save-start' }
  | { type: 'edit-save-success' }
  | { type: 'edit-save-error'; error?: string }
  | { type: 'delete-request'; tag: TagItem }
  | { type: 'delete-cancel' }
  | { type: 'delete-start' }
  | { type: 'delete-finish' }

export const initialManageTagsState: ManageTagsState = {
  createName: '',
  creating: false,
  editing: null,
  deleting: null,
}

export function manageTagsReducer(
  state: ManageTagsState,
  action: ManageTagsAction,
): ManageTagsState {
  switch (action.type) {
    case 'set-create-name':
      return { ...state, createName: action.value, createError: undefined }
    case 'create-start':
      return { ...state, creating: true, createError: undefined }
    case 'create-success':
      return { ...state, creating: false, createName: '', createError: undefined }
    case 'create-error':
      return { ...state, creating: false, createError: action.error }
    case 'edit-start':
      return { ...state, editing: { id: action.tag.id, name: action.tag.name, saving: false } }
    case 'edit-name':
      return state.editing === null
        ? state
        : { ...state, editing: { ...state.editing, name: action.value, error: undefined } }
    case 'edit-cancel':
      return { ...state, editing: null }
    case 'edit-save-start':
      return state.editing === null
        ? state
        : { ...state, editing: { ...state.editing, saving: true, error: undefined } }
    case 'edit-save-success':
      return { ...state, editing: null }
    case 'edit-save-error':
      return state.editing === null
        ? state
        : { ...state, editing: { ...state.editing, saving: false, error: action.error } }
    case 'delete-request':
      return { ...state, deleting: { tag: action.tag, pending: false } }
    case 'delete-cancel':
      return { ...state, deleting: null }
    case 'delete-start':
      return state.deleting === null
        ? state
        : { ...state, deleting: { ...state.deleting, pending: true } }
    case 'delete-finish':
      return { ...state, deleting: null }
  }
}
