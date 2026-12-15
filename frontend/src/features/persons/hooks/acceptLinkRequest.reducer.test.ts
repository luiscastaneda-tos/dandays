import { describe, expect, it } from 'vitest'
import {
  acceptLinkRequestReducer,
  INITIAL_ACCEPT_STATE,
} from '@/features/persons/hooks/acceptLinkRequest.reducer'

describe('acceptLinkRequestReducer', () => {
  it('preselects existing mode and matching suggestion when available', () => {
    const state = acceptLinkRequestReducer(INITIAL_ACCEPT_STATE, {
      type: 'load_success',
      detail: {
        id: 'lr-1',
        status: 'pending',
        from: {
          userId: 'u-1',
          displayName: 'Diego Martínez',
          username: 'diegomtz',
          avatarUrl: null,
        },
        theirLabel: 'Hermana',
        alreadyLinkedPerson: null,
        suggestions: [
          {
            personId: 'p-1',
            displayName: 'Abuela',
            relationship: 'Abuela',
            avatarUrl: null,
            matchesName: false,
          },
          {
            personId: 'p-2',
            displayName: 'Diego',
            relationship: 'Hermano',
            avatarUrl: null,
            matchesName: true,
          },
        ],
      },
    })

    expect(state.mode).toBe('existing')
    expect(state.selectedPersonId).toBe('p-2')
  })

  it('defaults to new mode when there are no unlinked suggestions', () => {
    const state = acceptLinkRequestReducer(INITIAL_ACCEPT_STATE, {
      type: 'load_success',
      detail: {
        id: 'lr-1',
        status: 'pending',
        from: {
          userId: 'u-1',
          displayName: 'Diego Martínez',
          username: 'diegomtz',
          avatarUrl: null,
        },
        theirLabel: null,
        alreadyLinkedPerson: null,
        suggestions: [],
      },
    })

    expect(state.mode).toBe('new')
    expect(state.selectedPersonId).toBeNull()
  })
})
