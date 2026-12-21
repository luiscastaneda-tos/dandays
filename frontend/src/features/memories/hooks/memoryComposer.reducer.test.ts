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

  it('sets and clears the emotion, closing its panel when chosen', () => {
    let state = createInitialComposerState({ folderId: 'folder-1' })
    expect(state.emotion).toBeNull()

    state = memoryComposerReducer(state, { type: 'toggle_panel', panel: 'emotion' })
    state = memoryComposerReducer(state, { type: 'set_emotion', value: 'happy' })
    expect(state.emotion).toBe('happy')
    expect(state.openPanel).toBeNull()

    state = memoryComposerReducer(state, { type: 'set_emotion', value: null })
    expect(state.emotion).toBeNull()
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
})
