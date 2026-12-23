import { describe, expect, it } from 'vitest'
import {
  createInitialComposerState,
  memoryComposerReducer,
} from '@/features/memories/hooks/memoryComposer.reducer'

describe('memoryComposerReducer', () => {
  it('toggles mentions and toolbar panels cleanly', () => {
    let state = createInitialComposerState({ folderId: 'folder-1' })

    state = memoryComposerReducer(state, { type: 'toggle_panel', panel: 'persons' })
    expect(state.openPanel).toBe('persons')

    state = memoryComposerReducer(state, {
      type: 'toggle_mention',
      person: { id: 'p-1', displayName: 'Ana Ruiz', avatarUrl: null },
    })
    expect(state.mentions).toHaveLength(1)

    state = memoryComposerReducer(state, {
      type: 'toggle_mention',
      person: { id: 'p-1', displayName: 'Ana Ruiz', avatarUrl: null },
    })
    expect(state.mentions).toHaveLength(0)

    state = memoryComposerReducer(state, { type: 'toggle_panel', panel: 'persons' })
    expect(state.openPanel).toBeNull()
  })

  it('adds a newly created person once and keeps the panel open', () => {
    let state = createInitialComposerState({ folderId: 'folder-1' })
    state = memoryComposerReducer(state, { type: 'toggle_panel', panel: 'persons' })
    const person = { id: 'p-9', displayName: 'Pau Ruiz', avatarUrl: null }

    state = memoryComposerReducer(state, { type: 'add_mention', person })
    state = memoryComposerReducer(state, { type: 'add_mention', person })

    expect(state.mentions).toEqual([person])
    expect(state.openPanel).toBe('persons')
  })

  it('toggles up to 5 emotions across families and removes selected ones', () => {
    let state = createInitialComposerState({ folderId: 'folder-1' })
    expect(state.emotions).toEqual([])

    state = memoryComposerReducer(state, { type: 'toggle_panel', panel: 'emotion' })
    state = memoryComposerReducer(state, { type: 'toggle_emotion', slug: 'alegria' })
    state = memoryComposerReducer(state, { type: 'toggle_emotion', slug: 'gratitud' })
    state = memoryComposerReducer(state, { type: 'toggle_emotion', slug: 'nostalgia' })
    state = memoryComposerReducer(state, { type: 'toggle_emotion', slug: 'asombro' })
    state = memoryComposerReducer(state, { type: 'toggle_emotion', slug: 'serenidad' })
    state = memoryComposerReducer(state, { type: 'toggle_emotion', slug: 'ternura' })
    expect(state.emotions).toEqual(['alegria', 'gratitud', 'nostalgia', 'asombro', 'serenidad'])
    expect(state.openPanel).toBe('emotion')

    state = memoryComposerReducer(state, { type: 'toggle_emotion', slug: 'gratitud' })
    expect(state.emotions).toEqual(['alegria', 'nostalgia', 'asombro', 'serenidad'])
  })

  it('clears field error when editing title or changing folder', () => {
    let state = createInitialComposerState({ folderId: 'folder-1' })
    state = memoryComposerReducer(state, {
      type: 'submit_failed',
      formError: null,
      fieldErrors: { title: ['Ponle un título'], folderId: ['Rama inválida'] },
    })

    state = memoryComposerReducer(state, { type: 'set_title', value: 'Comida del domingo' })
    expect(state.fieldErrors.title).toBeUndefined()
    expect(state.fieldErrors.folderId).toEqual(['Rama inválida'])

    state = memoryComposerReducer(state, { type: 'set_folder', folderId: 'folder-2' })
    expect(state.folderId).toBe('folder-2')
    expect(state.fieldErrors.folderId).toBeUndefined()
  })

  it('leaves folderId empty and opens folder picker when created without defaultFolderId', () => {
    const rootState = createInitialComposerState({})
    expect(rootState.folderId).toBe('')
    expect(rootState.openPanel).toBe('folder')

    const explicitEmpty = createInitialComposerState({ folderId: '' })
    expect(explicitEmpty.folderId).toBe('')
    expect(explicitEmpty.openPanel).toBe('folder')

    const insideFolder = createInitialComposerState({ folderId: 'folder-1' })
    expect(insideFolder.folderId).toBe('folder-1')
    expect(insideFolder.openPanel).toBeNull()

    const chosen = memoryComposerReducer(rootState, { type: 'set_folder', folderId: 'folder-2' })
    expect(chosen.folderId).toBe('folder-2')
    expect(chosen.openPanel).toBeNull()
  })

  it('tracks draft privacy state and modal open flag', () => {
    let state = createInitialComposerState({ folderId: 'folder-1' })
    expect(state.privacy.viewMode).toBe('inherit')
    expect(state.privacyModalOpen).toBe(false)

    state = memoryComposerReducer(state, { type: 'open_privacy_modal' })
    expect(state.privacyModalOpen).toBe(true)

    state = memoryComposerReducer(state, {
      type: 'set_privacy',
      privacy: {
        viewMode: 'only_me',
        uploadMode: 'only_me',
        viewGrants: [],
        uploadGrants: [],
        public: false,
      },
    })
    expect(state.privacyModalOpen).toBe(false)
    expect(state.privacy.viewMode).toBe('only_me')
  })
})
