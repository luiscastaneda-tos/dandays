import type { FieldErrors } from '@/lib/action-result'
import { MEMORY_EMOTIONS_MAX_COUNT, type EmotionSlug } from '@/lib/emotions'
import { DEFAULT_MEMORY_PRIVACY_DRAFT } from '@/features/memories/hooks/memoryPrivacy.reducer'
import type { MediaKind } from '@/features/memories/media-validation'
import type { MemoryDetail, MemoryPrivacyDraft, PersonChoice } from '@/features/memories/types'

export type ComposerPanel = 'folder' | 'date' | 'place' | 'persons' | 'emotion' | null

export type SelectedComposerFile = {
  id: string
  file: File
  kind: MediaKind | null
  previewUrl: string | null
  error: string | null
}

export type MemoryComposerState = {
  folderId: string
  title: string
  description: string
  happenedAt: string
  place: string
  emotions: EmotionSlug[]
  mentions: PersonChoice[]
  files: SelectedComposerFile[]
  privacy: MemoryPrivacyDraft
  privacyModalOpen: boolean
  openPanel: ComposerPanel
  submitting: boolean
  fieldErrors: FieldErrors
  formError: string | null
  createdForUpload: MemoryDetail | null
}

export type MemoryComposerAction =
  | { type: 'set_folder'; folderId: string }
  | { type: 'set_title'; value: string }
  | { type: 'set_description'; value: string }
  | { type: 'set_happened_at'; value: string }
  | { type: 'set_place'; value: string }
  | { type: 'toggle_emotion'; slug: EmotionSlug }
  | { type: 'toggle_mention'; person: PersonChoice }
  | { type: 'add_mention'; person: PersonChoice }
  | { type: 'clear_mentions' }
  | { type: 'add_files'; items: SelectedComposerFile[] }
  | { type: 'remove_file'; id: string }
  | { type: 'open_privacy_modal' }
  | { type: 'close_privacy_modal' }
  | { type: 'set_privacy'; privacy: MemoryPrivacyDraft }
  | { type: 'toggle_panel'; panel: Exclude<ComposerPanel, null> }
  | { type: 'close_panel' }
  | { type: 'submit_start' }
  | { type: 'submit_failed'; formError: string | null; fieldErrors?: FieldErrors }
  | { type: 'created_with_files'; memory: MemoryDetail }

export function createInitialComposerState(init: {
  folderId?: string
  memory?: MemoryDetail
}): MemoryComposerState {
  if (init.memory !== undefined) {
    return {
      folderId: init.memory.folder.id,
      title: init.memory.title,
      description: init.memory.description ?? '',
      happenedAt: init.memory.happenedAt ?? '',
      place: init.memory.place ?? '',
      emotions: [...init.memory.emotions],
      mentions: (init.memory.mentions ?? []).map((mention) => ({
        id: mention.personId,
        displayName: mention.displayName,
        avatarUrl: mention.avatarUrl,
      })),
      files: [],
      privacy: DEFAULT_MEMORY_PRIVACY_DRAFT,
      privacyModalOpen: false,
      openPanel: null,
      submitting: false,
      fieldErrors: {},
      formError: null,
      createdForUpload: null,
    }
  }
  const folderId = init.folderId ?? ''
  return {
    folderId,
    title: '',
    description: '',
    happenedAt: '',
    place: '',
    emotions: [],
    mentions: [],
    files: [],
    privacy: DEFAULT_MEMORY_PRIVACY_DRAFT,
    privacyModalOpen: false,
    openPanel: folderId === '' ? 'folder' : null,
    submitting: false,
    fieldErrors: {},
    formError: null,
    createdForUpload: null,
  }
}

export function memoryComposerReducer(
  state: MemoryComposerState,
  action: MemoryComposerAction,
): MemoryComposerState {
  switch (action.type) {
    case 'set_folder':
      return {
        ...state,
        folderId: action.folderId,
        openPanel: state.openPanel === 'folder' ? null : state.openPanel,
        fieldErrors: { ...state.fieldErrors, folderId: undefined },
      }
    case 'set_title':
      return {
        ...state,
        title: action.value,
        fieldErrors: { ...state.fieldErrors, title: undefined },
      }
    case 'set_description':
      return {
        ...state,
        description: action.value,
        fieldErrors: { ...state.fieldErrors, description: undefined },
      }
    case 'set_happened_at':
      return {
        ...state,
        happenedAt: action.value,
        fieldErrors: { ...state.fieldErrors, happenedAt: undefined },
      }
    case 'set_place':
      return {
        ...state,
        place: action.value,
        fieldErrors: { ...state.fieldErrors, place: undefined },
      }
    case 'toggle_emotion': {
      const exists = state.emotions.includes(action.slug)
      if (exists) {
        return {
          ...state,
          emotions: state.emotions.filter((slug) => slug !== action.slug),
        }
      }
      if (state.emotions.length >= MEMORY_EMOTIONS_MAX_COUNT) {
        return state
      }
      return {
        ...state,
        emotions: [...state.emotions, action.slug],
      }
    }
    case 'toggle_mention': {
      const exists = state.mentions.some((item) => item.id === action.person.id)
      return {
        ...state,
        mentions: exists
          ? state.mentions.filter((item) => item.id !== action.person.id)
          : [...state.mentions, action.person],
      }
    }
    case 'add_mention':
      return state.mentions.some((item) => item.id === action.person.id)
        ? state
        : { ...state, mentions: [...state.mentions, action.person] }
    case 'clear_mentions':
      return { ...state, mentions: [] }
    case 'add_files':
      return { ...state, files: [...state.files, ...action.items] }
    case 'remove_file':
      return { ...state, files: state.files.filter((item) => item.id !== action.id) }
    case 'open_privacy_modal':
      return { ...state, privacyModalOpen: true }
    case 'close_privacy_modal':
      return { ...state, privacyModalOpen: false }
    case 'set_privacy':
      return { ...state, privacy: action.privacy, privacyModalOpen: false }
    case 'toggle_panel':
      return { ...state, openPanel: state.openPanel === action.panel ? null : action.panel }
    case 'close_panel':
      return { ...state, openPanel: null }
    case 'submit_start':
      return { ...state, submitting: true, formError: null, fieldErrors: {} }
    case 'submit_failed':
      return {
        ...state,
        submitting: false,
        formError: action.formError,
        fieldErrors: action.fieldErrors ?? {},
      }
    case 'created_with_files':
      return { ...state, submitting: false, createdForUpload: action.memory }
  }
}
