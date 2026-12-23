import { describe, expect, it } from 'vitest'
import {
  createInitialMemoryPrivacyState,
  DEFAULT_MEMORY_PRIVACY_DRAFT,
  memoryPrivacyReducer,
  toMemoryPrivacyInput,
} from '@/features/memories/hooks/memoryPrivacy.reducer'
import type { MemoryAccessData, ShareCandidate } from '@/features/memories/types'

const personA: ShareCandidate = {
  type: 'person',
  id: '11111111-1111-4111-8111-111111111111',
  displayName: 'Diego',
  avatarUrl: null,
  linked: true,
}

const tagA: ShareCandidate = {
  type: 'tag',
  id: '22222222-2222-4222-8222-222222222222',
  name: 'primos',
  personCount: 4,
  linkedCount: 3,
}

const sampleAccessData: MemoryAccessData = {
  viewMode: 'inherit',
  uploadMode: 'selected',
  public: { active: false, link: null },
  inherited: {
    fromFolder: { id: 'f-1', name: 'Familia' },
    count: 5,
    preview: [personA],
  },
  viewGrants: [{ target: tagA }],
  uploadGrants: [{ target: personA }],
  contactsCount: 18,
  effective: { viewers: 6, uploaders: 1 },
}

describe('memoryPrivacyReducer', () => {
  it('loads access data in edit mode and clears dirty state', () => {
    let state = createInitialMemoryPrivacyState({ mode: 'edit' })
    expect(state.loading).toBe(true)

    state = memoryPrivacyReducer(state, { type: 'load_success', data: sampleAccessData })
    expect(state.loading).toBe(false)
    expect(state.viewMode).toBe('inherit')
    expect(state.uploadMode).toBe('selected')
    expect(state.isPublic).toBe(false)
    expect(state.viewGrants).toEqual([tagA])
    expect(state.uploadGrants).toEqual([personA])
    expect(state.contactsCount).toBe(18)
    expect(state.dirty).toBe(false)
  })

  it('enforces uploadMode=contacts consistency rule across Section 1 and public base select', () => {
    let state = createInitialMemoryPrivacyState({
      mode: 'draft',
      draft: DEFAULT_MEMORY_PRIVACY_DRAFT,
      folderId: 'f-1',
      folderName: 'Familia',
      folderAccess: null,
    })

    state = memoryPrivacyReducer(state, { type: 'set_upload_mode', uploadMode: 'contacts' })
    expect(state.uploadMode).toBe('contacts')
    expect(state.viewMode).toBe('contacts')
    expect(state.dirty).toBe(true)

    state = memoryPrivacyReducer(state, { type: 'set_view_option', option: 'only_me' })
    expect(state.viewMode).toBe('contacts')
    expect(state.isPublic).toBe(false)

    state = memoryPrivacyReducer(state, { type: 'set_view_option', option: 'selected' })
    expect(state.viewMode).toBe('contacts')

    state = memoryPrivacyReducer(state, { type: 'set_view_option', option: 'public' })
    expect(state.isPublic).toBe(true)
    expect(state.viewMode).toBe('contacts')

    state = memoryPrivacyReducer(state, { type: 'set_public_base_view_mode', viewMode: 'inherit' })
    expect(state.viewMode).toBe('contacts')
  })

  it('defaults public base viewMode to contacts and preserves grants across mode switches', () => {
    let state = createInitialMemoryPrivacyState({
      mode: 'draft',
      draft: DEFAULT_MEMORY_PRIVACY_DRAFT,
      folderId: 'f-1',
      folderName: 'Familia',
      folderAccess: null,
    })

    state = memoryPrivacyReducer(state, { type: 'add_view_grant', target: personA })
    state = memoryPrivacyReducer(state, { type: 'add_upload_grant', target: tagA })
    state = memoryPrivacyReducer(state, { type: 'set_view_option', option: 'public' })
    expect(state.isPublic).toBe(true)
    expect(state.viewMode).toBe('contacts')

    state = memoryPrivacyReducer(state, { type: 'set_public_base_view_mode', viewMode: 'selected' })
    expect(state.viewMode).toBe('selected')

    state = memoryPrivacyReducer(state, { type: 'set_view_option', option: 'only_me' })
    expect(state.isPublic).toBe(false)
    expect(state.viewMode).toBe('only_me')
    expect(state.viewGrants).toEqual([personA])
    expect(state.uploadGrants).toEqual([tagA])

    expect(
      toMemoryPrivacyInput({
        viewMode: state.viewMode,
        uploadMode: state.uploadMode,
        viewGrants: state.viewGrants,
        uploadGrants: state.uploadGrants,
        public: state.isPublic,
      }),
    ).toEqual({
      viewMode: 'only_me',
      uploadMode: 'only_me',
      viewGrants: [{ personId: personA.id }],
      uploadGrants: [{ tagId: tagA.id }],
      public: false,
    })
  })
})
