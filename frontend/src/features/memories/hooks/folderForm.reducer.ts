import type { FieldErrors } from '@/lib/action-result'

export type FolderFormState = {
  name: string
  parentId: string
  submitting: boolean
  formError: string | null
  fieldErrors: FieldErrors
}

export type FolderFormAction =
  | { type: 'set_name'; value: string }
  | { type: 'set_parent'; value: string }
  | { type: 'submit_start' }
  | { type: 'submit_failed'; formError: string | null; fieldErrors?: FieldErrors }

export function folderFormReducer(
  state: FolderFormState,
  action: FolderFormAction,
): FolderFormState {
  switch (action.type) {
    case 'set_name':
      return {
        ...state,
        name: action.value,
        fieldErrors: { ...state.fieldErrors, name: undefined },
      }
    case 'set_parent':
      return {
        ...state,
        parentId: action.value,
        fieldErrors: { ...state.fieldErrors, parentId: undefined },
      }
    case 'submit_start':
      return { ...state, submitting: true, formError: null, fieldErrors: {} }
    case 'submit_failed':
      return {
        ...state,
        submitting: false,
        formError: action.formError,
        fieldErrors: action.fieldErrors ?? {},
      }
  }
}
