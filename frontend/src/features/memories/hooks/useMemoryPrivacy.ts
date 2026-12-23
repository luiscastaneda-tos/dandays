import { useEffect, useReducer } from 'react'
import { memoriesCopy } from '@/features/memories/copy'
import {
  createInitialMemoryPrivacyState,
  memoryPrivacyReducer,
  toGrantInput,
} from '@/features/memories/hooks/memoryPrivacy.reducer'
import { targetDisplayLabel, targetKey } from '@/features/memories/privacy-targets'
import {
  getFolderAccessAction,
  getLinkedContactsCountAction,
  getMemoryAccessAction,
  updateMemoryAccessAction,
} from '@/features/memories/social-actions'
import type {
  FolderAccessSummary,
  GrantTargetItem,
  MemoryAccessData,
  MemoryPrivacyDraft,
} from '@/features/memories/types'
import { useToast } from '@/providers/ToastProvider'

export type UseMemoryPrivacyProps =
  | {
      open: boolean
      memoryId: string
      folderId: string
      memoryTitle: string
      ownerName?: string | null
      onClose: () => void
      onSaved: (updated: MemoryAccessData) => void
      onApplyDraft?: never
    }
  | {
      open: boolean
      memoryId?: never
      folderId: string
      folderName?: string | null
      folderAccess?: FolderAccessSummary | null
      initialDraft: MemoryPrivacyDraft
      ownerName?: string | null
      onClose: () => void
      onApplyDraft: (draft: MemoryPrivacyDraft) => void
      onSaved?: never
    }

export function useMemoryPrivacy(props: UseMemoryPrivacyProps) {
  const { open, folderId, ownerName = null, onClose } = props
  const isEditMode = props.memoryId !== undefined
  const toast = useToast()
  const { privacyModal, share } = memoriesCopy

  const [state, dispatch] = useReducer(
    memoryPrivacyReducer,
    isEditMode
      ? { mode: 'edit' as const }
      : {
          mode: 'draft' as const,
          draft: props.initialDraft,
          folderId,
          folderName: props.folderName ?? null,
          folderAccess: props.folderAccess ?? null,
        },
    createInitialMemoryPrivacyState,
  )

  const draftFolderName = props.memoryId === undefined ? (props.folderName ?? null) : null
  const draftFolderPeopleCount =
    props.memoryId === undefined ? (props.folderAccess?.peopleCount ?? 0) : 0

  useEffect(() => {
    if (!open) {
      return
    }
    let cancelled = false

    if (props.memoryId !== undefined) {
      const targetMemoryId = props.memoryId
      dispatch({ type: 'load_start' })
      void getMemoryAccessAction(targetMemoryId).then((res) => {
        if (cancelled) {
          return
        }
        if (!res.ok) {
          dispatch({ type: 'load_error', message: res.error.message })
          return
        }
        dispatch({ type: 'load_success', data: res.data })
      })
      return () => {
        cancelled = true
      }
    }

    void Promise.all([
      getLinkedContactsCountAction(),
      folderId !== '' ? getFolderAccessAction(folderId) : Promise.resolve(null),
    ]).then(([contactsRes, folderRes]) => {
      if (cancelled) {
        return
      }
      const nextContactsCount = contactsRes.ok ? contactsRes.data : undefined
      if (folderRes !== null && folderRes.ok) {
        const seen = new Set<string>()
        const combined: GrantTargetItem[] = []
        const rawEntries = [
          ...folderRes.data.direct,
          ...(folderRes.data.inheritsAccess ? folderRes.data.inherited : []),
        ]
        for (const entry of rawEntries) {
          const key = targetKey(entry.target)
          if (!seen.has(key)) {
            seen.add(key)
            combined.push(entry.target)
          }
        }
        dispatch({
          type: 'load_draft_context',
          contactsCount: nextContactsCount,
          inherited: {
            fromFolder:
              folderId !== '' && draftFolderName !== null && draftFolderName !== ''
                ? { id: folderId, name: draftFolderName }
                : null,
            count: Math.max(draftFolderPeopleCount, combined.length),
            preview: combined,
          },
        })
        return
      }
      dispatch({
        type: 'load_draft_context',
        contactsCount: nextContactsCount,
      })
    })

    return () => {
      cancelled = true
    }
  }, [draftFolderName, draftFolderPeopleCount, folderId, open, props.memoryId])

  function handleRequestClose() {
    if (state.saving) {
      return
    }
    if (state.dirty) {
      dispatch({ type: 'set_confirm_dialog', dialog: 'discard' })
      return
    }
    onClose()
  }

  async function commitChanges() {
    if (props.memoryId !== undefined) {
      dispatch({ type: 'save_start' })
      const res = await updateMemoryAccessAction(props.memoryId, folderId, {
        viewMode: state.viewMode,
        uploadMode: state.uploadMode,
        viewGrants: state.viewGrants.map(toGrantInput),
        uploadGrants: state.uploadGrants.map(toGrantInput),
        public: state.isPublic,
      })
      if (!res.ok) {
        dispatch({ type: 'save_error', message: res.error.message })
        return
      }
      dispatch({ type: 'save_done' })
      toast.success(privacyModal.savedToast)
      props.onSaved(res.data)
      onClose()
      return
    }

    props.onApplyDraft({
      viewMode: state.viewMode,
      uploadMode: state.uploadMode,
      viewGrants: state.viewGrants,
      uploadGrants: state.uploadGrants,
      public: state.isPublic,
    })
    onClose()
  }

  function handlePrimarySubmit() {
    if (!state.initialIsPublic && state.isPublic) {
      dispatch({ type: 'set_confirm_dialog', dialog: 'make_public' })
      return
    }
    if (state.initialIsPublic && !state.isPublic) {
      dispatch({ type: 'set_confirm_dialog', dialog: 'remove_public' })
      return
    }
    void commitChanges()
  }

  const contactsLocked = state.uploadMode === 'contacts'
  const viewGrantKeys = new Set(state.viewGrants.map(targetKey))
  const uploadGrantKeys = new Set(state.uploadGrants.map(targetKey))
  const selectedViewExcludedKeys = new Set([
    ...viewGrantKeys,
    ...(state.uploadMode === 'selected' ? uploadGrantKeys : []),
  ])
  const unpinnedViewGrants =
    state.uploadMode === 'selected'
      ? state.viewGrants.filter((item) => !uploadGrantKeys.has(targetKey(item)))
      : state.viewGrants
  const uploaderOnlyNames =
    state.uploadMode === 'selected' && state.viewMode !== 'contacts'
      ? state.uploadGrants
          .filter((item) => state.viewMode !== 'selected' || !viewGrantKeys.has(targetKey(item)))
          .map(targetDisplayLabel)
      : []

  const trimmedOwner = ownerName?.trim() ?? ''
  const { enableModal } = share.publicLink
  const ownerLine =
    trimmedOwner !== ''
      ? enableModal.willShowOwner(trimmedOwner)
      : enableModal.willShowOwnerFallback
  const willShowList = [...enableModal.willShowItems, ownerLine]

  const inheritedFolder = state.inherited.fromFolder
  const inheritedPeoplePreview = state.inherited.preview.map((item) => ({
    id: targetKey(item),
    label: targetDisplayLabel(item),
    avatarUrl: item.type === 'person' ? item.avatarUrl : null,
  }))

  return {
    isEditMode,
    state,
    dispatch,
    handleRequestClose,
    commitChanges,
    handlePrimarySubmit,
    contactsLocked,
    viewGrantKeys,
    uploadGrantKeys,
    selectedViewExcludedKeys,
    unpinnedViewGrants,
    uploaderOnlyNames,
    willShowList,
    inheritedFolder,
    inheritedPeoplePreview,
  }
}
