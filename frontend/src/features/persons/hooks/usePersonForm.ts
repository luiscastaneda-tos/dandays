'use client'

import { useReducer } from 'react'
import { appCopy } from '@/lib/app-copy'
import { uploadPreparedAvatar } from '@/lib/avatar-upload'
import {
  createPersonAction,
  deletePersonAction,
  requestPersonAvatarUploadAction,
  updatePersonAction,
} from '@/features/persons/actions'
import { personsCopy } from '@/features/persons/copy'
import {
  createPersonFormState,
  personFormReducer,
  type PersonFormTextField,
} from '@/features/persons/hooks/personForm.reducer'
import {
  personAvatarUploadMessages,
  sortTags,
  validatePersonFormIdentity,
} from '@/features/persons/schemas'
import type { PersonItem, PersonLifeStatus, TagItem } from '@/features/persons/types'
import { useToast } from '@/providers/ToastProvider'

type UsePersonFormArgs = {
  mode: 'create' | 'edit'
  person?: PersonItem
  onSaved: (person: PersonItem) => void
  onDeleted?: (personId: string) => void
  onClose: () => void
}

export function usePersonForm({ mode, person, onSaved, onDeleted, onClose }: UsePersonFormArgs) {
  const toast = useToast()
  const [state, dispatch] = useReducer(personFormReducer, person, createPersonFormState)

  const isEdit = mode === 'edit' && person !== undefined
  const linkedUser = isEdit ? person.linkedUser : null
  const isBusy = state.status === 'submitting' || state.status === 'deleting'

  async function submit() {
    if (isBusy) {
      return
    }
    const identityErrors = validatePersonFormIdentity({
      fullName: state.fullName,
      nickname: state.nickname,
      isLinked: linkedUser !== null,
    })
    if (identityErrors !== null) {
      dispatch({ type: 'set-field-errors', errors: identityErrors })
      return
    }

    dispatch({ type: 'set-status', status: 'submitting' })
    try {
      let uploadedAvatarPath: string | null | undefined = undefined
      if (state.selectedFile !== null) {
        const upload = await uploadPreparedAvatar(
          state.selectedFile,
          requestPersonAvatarUploadAction,
          personAvatarUploadMessages,
        )
        if (!upload.ok) {
          if (upload.error.fieldErrors !== undefined) {
            dispatch({ type: 'set-field-errors', errors: upload.error.fieldErrors })
          } else {
            dispatch({ type: 'set-status', status: 'idle' })
            toast.error(upload.error.message)
          }
          return
        }
        uploadedAvatarPath = upload.data
      } else if (state.clearCustomAvatar) {
        uploadedAvatarPath = null
      }

      const result = isEdit
        ? await updatePersonAction(person.id, {
            fullName: state.fullName,
            nickname: state.nickname,
            relationship: state.relationship,
            birthday: state.birthday,
            lifeStatus: state.lifeStatus,
            phone: state.phone,
            email: state.email,
            ...(uploadedAvatarPath !== undefined ? { avatarPath: uploadedAvatarPath } : {}),
            tagIds: state.tagIds,
          })
        : await createPersonAction({
            fullName: state.fullName,
            nickname: state.nickname,
            relationship: state.relationship,
            birthday: state.birthday,
            lifeStatus: state.lifeStatus,
            phone: state.phone,
            email: state.email,
            avatarPath: uploadedAvatarPath ?? null,
            tagIds: state.tagIds,
          })

      if (!result.ok) {
        if (result.error.fieldErrors !== undefined) {
          dispatch({ type: 'set-field-errors', errors: result.error.fieldErrors })
        } else {
          dispatch({ type: 'set-status', status: 'idle' })
          toast.error(result.error.message)
        }
        return
      }

      dispatch({ type: 'set-status', status: 'idle' })
      toast.success(isEdit ? personsCopy.toasts.personUpdated : personsCopy.toasts.personCreated)
      onSaved(result.data)
      onClose()
    } catch {
      dispatch({ type: 'set-status', status: 'idle' })
      toast.error(appCopy.errors.unexpected)
    }
  }

  async function confirmDelete() {
    if (!isEdit || isBusy) {
      return
    }
    dispatch({ type: 'set-status', status: 'deleting' })
    try {
      const result = await deletePersonAction(person.id)
      if (!result.ok) {
        dispatch({ type: 'set-status', status: 'idle' })
        toast.error(result.error.message)
        return
      }
      dispatch({ type: 'set-status', status: 'idle' })
      toast.success(personsCopy.toasts.personDeleted)
      onClose()
      onDeleted?.(person.id)
    } catch {
      dispatch({ type: 'set-status', status: 'idle' })
      toast.error(appCopy.errors.unexpected)
    }
  }

  return {
    state,
    linkedUser,
    isBusy,
    mergeTags: (serverTags: readonly TagItem[]) => {
      const seen = new Set(serverTags.map((tag) => tag.id))
      const extra = state.addedTags.filter((tag) => !seen.has(tag.id))
      return sortTags([...serverTags, ...extra])
    },
    setField: (field: PersonFormTextField, value: string) =>
      dispatch({ type: 'set-field', field, value }),
    setLifeStatus: (value: PersonLifeStatus) => dispatch({ type: 'set-life-status', value }),
    setTagIds: (tagIds: string[]) => dispatch({ type: 'set-tags', tagIds }),
    registerCreatedTag: (tag: TagItem) => dispatch({ type: 'add-tag', tag }),
    setFile: (file: File | null) => dispatch({ type: 'set-file', file }),
    clearSavedAvatar: () => dispatch({ type: 'clear-saved-avatar' }),
    openDeleteConfirm: () => dispatch({ type: 'set-status', status: 'confirm-delete' }),
    closeDeleteConfirm: () => dispatch({ type: 'set-status', status: 'idle' }),
    submit,
    confirmDelete,
  }
}
