import type {
  FolderAccessSummary,
  GrantTargetItem,
  MemoryAccessData,
  MemoryAccessGrantInput,
  MemoryPrivacyDraft,
  MemoryPrivacyInput,
  MemoryUploadMode,
  MemoryViewMode,
} from '@/features/memories/types'

export type MemoryPrivacyConfirmDialog = null | 'discard' | 'make_public' | 'remove_public'

export type MemoryPrivacyInheritedInfo = {
  fromFolder: { id: string; name: string } | null
  count: number
  preview: GrantTargetItem[]
}

export type MemoryPrivacyState = {
  loading: boolean
  saving: boolean
  error: string | null
  viewMode: MemoryViewMode
  uploadMode: MemoryUploadMode
  isPublic: boolean
  initialIsPublic: boolean
  viewGrants: GrantTargetItem[]
  uploadGrants: GrantTargetItem[]
  inherited: MemoryPrivacyInheritedInfo
  contactsCount: number
  showInherited: boolean
  showInheritExtrasSearch: boolean
  dirty: boolean
  confirmDialog: MemoryPrivacyConfirmDialog
}

export type MemoryPrivacyAction =
  | { type: 'load_start' }
  | { type: 'load_success'; data: MemoryAccessData }
  | { type: 'load_error'; message: string }
  | {
      type: 'load_draft_context'
      contactsCount?: number
      inherited?: MemoryPrivacyInheritedInfo
    }
  | { type: 'set_view_option'; option: MemoryViewMode | 'public' }
  | { type: 'set_public_base_view_mode'; viewMode: MemoryViewMode }
  | { type: 'set_upload_mode'; uploadMode: MemoryUploadMode }
  | { type: 'add_view_grant'; target: GrantTargetItem }
  | { type: 'remove_view_grant'; targetType: 'person' | 'tag'; targetId: string }
  | { type: 'add_upload_grant'; target: GrantTargetItem }
  | { type: 'remove_upload_grant'; targetType: 'person' | 'tag'; targetId: string }
  | { type: 'toggle_inherited_preview' }
  | { type: 'open_inherit_extras_search' }
  | { type: 'set_confirm_dialog'; dialog: MemoryPrivacyConfirmDialog }
  | { type: 'save_start' }
  | { type: 'save_error'; message: string }
  | { type: 'save_done' }

export const DEFAULT_MEMORY_PRIVACY_DRAFT: MemoryPrivacyDraft = {
  viewMode: 'inherit',
  uploadMode: 'only_me',
  viewGrants: [],
  uploadGrants: [],
  public: false,
}

export function toGrantInput(target: GrantTargetItem): MemoryAccessGrantInput {
  return target.type === 'person' ? { personId: target.id } : { tagId: target.id }
}

export function toMemoryPrivacyInput(draft: MemoryPrivacyDraft): MemoryPrivacyInput {
  return {
    viewMode: draft.viewMode,
    uploadMode: draft.uploadMode,
    viewGrants: draft.viewGrants.map(toGrantInput),
    uploadGrants: draft.uploadGrants.map(toGrantInput),
    public: draft.public,
  }
}

export function createInitialMemoryPrivacyState(
  init:
    | { mode: 'edit' }
    | {
        mode: 'draft'
        draft: MemoryPrivacyDraft
        folderId: string
        folderName: string | null
        folderAccess: FolderAccessSummary | null
      },
): MemoryPrivacyState {
  if (init.mode === 'edit') {
    return {
      loading: true,
      saving: false,
      error: null,
      viewMode: 'inherit',
      uploadMode: 'only_me',
      isPublic: false,
      initialIsPublic: false,
      viewGrants: [],
      uploadGrants: [],
      inherited: { fromFolder: null, count: 0, preview: [] },
      contactsCount: 0,
      showInherited: false,
      showInheritExtrasSearch: false,
      dirty: false,
      confirmDialog: null,
    }
  }

  const preview: GrantTargetItem[] = (init.folderAccess?.preview ?? []).map((person, index) => ({
    type: 'person',
    id: `preview-${String(index)}-${person.displayName}`,
    displayName: person.displayName,
    avatarUrl: person.avatarUrl,
    linked: true,
  }))

  return {
    loading: false,
    saving: false,
    error: null,
    viewMode: init.draft.viewMode,
    uploadMode: init.draft.uploadMode,
    isPublic: init.draft.public,
    initialIsPublic: init.draft.public,
    viewGrants: init.draft.viewGrants,
    uploadGrants: init.draft.uploadGrants,
    inherited: {
      fromFolder:
        init.folderId !== '' && init.folderName !== null && init.folderName !== ''
          ? { id: init.folderId, name: init.folderName }
          : null,
      count: init.folderAccess?.peopleCount ?? 0,
      preview,
    },
    contactsCount: 0,
    showInherited: false,
    showInheritExtrasSearch: init.draft.viewGrants.length > 0,
    dirty: false,
    confirmDialog: null,
  }
}

function addTargetIfMissing(list: GrantTargetItem[], target: GrantTargetItem): GrantTargetItem[] {
  const exists = list.some((item) => item.type === target.type && item.id === target.id)
  return exists ? list : [...list, target]
}

function removeTarget(
  list: GrantTargetItem[],
  targetType: 'person' | 'tag',
  targetId: string,
): GrantTargetItem[] {
  return list.filter((item) => !(item.type === targetType && item.id === targetId))
}

export function memoryPrivacyReducer(
  state: MemoryPrivacyState,
  action: MemoryPrivacyAction,
): MemoryPrivacyState {
  switch (action.type) {
    case 'load_start':
      return { ...state, loading: true, error: null }
    case 'load_success':
      return {
        ...state,
        loading: false,
        error: null,
        viewMode: action.data.viewMode,
        uploadMode: action.data.uploadMode,
        isPublic: action.data.public.active,
        initialIsPublic: action.data.public.active,
        viewGrants: action.data.viewGrants.map((grant) => grant.target),
        uploadGrants: action.data.uploadGrants.map((grant) => grant.target),
        inherited: {
          fromFolder: action.data.inherited.fromFolder,
          count: action.data.inherited.count,
          preview: action.data.inherited.preview,
        },
        contactsCount: action.data.contactsCount,
        showInheritExtrasSearch: action.data.viewGrants.length > 0,
        dirty: false,
      }
    case 'load_error':
      return { ...state, loading: false, error: action.message }
    case 'load_draft_context':
      return {
        ...state,
        contactsCount: action.contactsCount ?? state.contactsCount,
        inherited: action.inherited ?? state.inherited,
      }
    case 'set_view_option': {
      if (
        state.uploadMode === 'contacts' &&
        action.option !== 'contacts' &&
        action.option !== 'public'
      ) {
        return state
      }
      if (action.option === 'public') {
        return {
          ...state,
          isPublic: true,
          viewMode: state.isPublic ? state.viewMode : 'contacts',
          dirty: true,
          error: null,
        }
      }
      return {
        ...state,
        isPublic: false,
        viewMode: action.option,
        dirty: true,
        error: null,
      }
    }
    case 'set_public_base_view_mode': {
      if (state.uploadMode === 'contacts' && action.viewMode !== 'contacts') {
        return state
      }
      return {
        ...state,
        viewMode: action.viewMode,
        dirty: true,
        error: null,
      }
    }
    case 'set_upload_mode':
      return {
        ...state,
        uploadMode: action.uploadMode,
        viewMode: action.uploadMode === 'contacts' ? 'contacts' : state.viewMode,
        dirty: true,
        error: null,
      }
    case 'add_view_grant':
      return {
        ...state,
        viewGrants: addTargetIfMissing(state.viewGrants, action.target),
        dirty: true,
        error: null,
      }
    case 'remove_view_grant':
      return {
        ...state,
        viewGrants: removeTarget(state.viewGrants, action.targetType, action.targetId),
        dirty: true,
        error: null,
      }
    case 'add_upload_grant':
      return {
        ...state,
        uploadGrants: addTargetIfMissing(state.uploadGrants, action.target),
        dirty: true,
        error: null,
      }
    case 'remove_upload_grant':
      return {
        ...state,
        uploadGrants: removeTarget(state.uploadGrants, action.targetType, action.targetId),
        dirty: true,
        error: null,
      }
    case 'toggle_inherited_preview':
      return { ...state, showInherited: !state.showInherited }
    case 'open_inherit_extras_search':
      return { ...state, showInheritExtrasSearch: true }
    case 'set_confirm_dialog':
      return { ...state, confirmDialog: action.dialog }
    case 'save_start':
      return { ...state, saving: true, error: null }
    case 'save_error':
      return { ...state, saving: false, confirmDialog: null, error: action.message }
    case 'save_done':
      return {
        ...state,
        saving: false,
        dirty: false,
        confirmDialog: null,
        initialIsPublic: state.isPublic,
      }
  }
}
