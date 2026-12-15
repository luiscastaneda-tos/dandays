'use client'

import { useReducer } from 'react'
import { appCopy } from '@/lib/app-copy'
import { personsCopy } from '@/features/persons/copy'
import {
  initialManageTagsState,
  manageTagsReducer,
} from '@/features/persons/hooks/manageTags.reducer'
import { createTagAction, deleteTagAction, renameTagAction } from '@/features/persons/tag-actions'
import type { TagItem } from '@/features/persons/types'
import { useToast } from '@/providers/ToastProvider'

export function useManageTags(onMutated: (deletedTagId?: string) => void) {
  const toast = useToast()
  const [state, dispatch] = useReducer(manageTagsReducer, initialManageTagsState)
  const isBusy =
    state.creating || state.editing?.saving === true || state.deleting?.pending === true

  async function submitCreate() {
    if (isBusy) {
      return
    }
    dispatch({ type: 'create-start' })
    try {
      const result = await createTagAction(state.createName)
      if (!result.ok) {
        const fieldMsg = result.error.fieldErrors?.name?.[0]
        if (fieldMsg !== undefined) {
          dispatch({ type: 'create-error', error: fieldMsg })
        } else {
          dispatch({ type: 'create-error' })
          toast.error(result.error.message)
        }
        return
      }
      dispatch({ type: 'create-success' })
      toast.success(personsCopy.tagsModal.created)
      onMutated()
    } catch {
      dispatch({ type: 'create-error' })
      toast.error(appCopy.errors.unexpected)
    }
  }

  async function submitRename() {
    if (state.editing === null || isBusy) {
      return
    }
    const { id, name } = state.editing
    dispatch({ type: 'edit-save-start' })
    try {
      const result = await renameTagAction(id, name)
      if (!result.ok) {
        const fieldMsg = result.error.fieldErrors?.name?.[0]
        if (fieldMsg !== undefined) {
          dispatch({ type: 'edit-save-error', error: fieldMsg })
        } else {
          dispatch({ type: 'edit-save-error' })
          toast.error(result.error.message)
        }
        return
      }
      dispatch({ type: 'edit-save-success' })
      toast.success(personsCopy.tagsModal.renamed)
      onMutated()
    } catch {
      dispatch({ type: 'edit-save-error' })
      toast.error(appCopy.errors.unexpected)
    }
  }

  async function confirmDelete() {
    if (state.deleting === null || isBusy) {
      return
    }
    const tagId = state.deleting.tag.id
    dispatch({ type: 'delete-start' })
    try {
      const result = await deleteTagAction(tagId)
      if (!result.ok) {
        dispatch({ type: 'delete-finish' })
        toast.error(result.error.message)
        return
      }
      dispatch({ type: 'delete-finish' })
      toast.success(personsCopy.tagsModal.deleted)
      onMutated(tagId)
    } catch {
      dispatch({ type: 'delete-finish' })
      toast.error(appCopy.errors.unexpected)
    }
  }

  return {
    state,
    isBusy,
    setCreateName: (value: string) => dispatch({ type: 'set-create-name', value }),
    startEdit: (tag: TagItem) => dispatch({ type: 'edit-start', tag }),
    setEditName: (value: string) => dispatch({ type: 'edit-name', value }),
    cancelEdit: () => dispatch({ type: 'edit-cancel' }),
    requestDelete: (tag: TagItem) => dispatch({ type: 'delete-request', tag }),
    cancelDelete: () => dispatch({ type: 'delete-cancel' }),
    submitCreate,
    submitRename,
    confirmDelete,
  }
}
