import { describe, expect, it } from 'vitest'
import {
  INITIAL_SHARE_ACCESS_STATE,
  shareAccessReducer,
} from '@/features/memories/hooks/shareAccess.reducer'
import type { ShareCandidate } from '@/features/memories/types'

const personCandidate: ShareCandidate = {
  type: 'person',
  id: '11111111-1111-4111-8111-111111111111',
  displayName: 'Ana Ruiz',
  avatarUrl: null,
  linked: true,
}

const tagCandidate: ShareCandidate = {
  type: 'tag',
  id: '22222222-2222-4222-8222-222222222222',
  name: 'familia',
  personCount: 3,
  linkedCount: 2,
}

describe('shareAccessReducer', () => {
  it('loads data cleanly and clears dirty flag', () => {
    const loaded = shareAccessReducer(INITIAL_SHARE_ACCESS_STATE, {
      type: 'load_success',
      inheritsAccess: false,
      parent: { id: 'p-1', name: 'Familia' },
      direct: [{ target: personCandidate, level: 'comment' }],
      inherited: [],
    })
    expect(loaded.loading).toBe(false)
    expect(loaded.inheritsAccess).toBe(false)
    expect(loaded.direct).toHaveLength(1)
    expect(loaded.dirty).toBe(false)
  })

  it('adds candidates without duplicates, updates person level, and removes targets', () => {
    let state = shareAccessReducer(INITIAL_SHARE_ACCESS_STATE, {
      type: 'load_success',
      inheritsAccess: true,
      parent: null,
      direct: [],
      inherited: [],
    })

    state = shareAccessReducer(state, { type: 'add_candidate', candidate: personCandidate })
    state = shareAccessReducer(state, { type: 'add_candidate', candidate: personCandidate })
    state = shareAccessReducer(state, { type: 'add_candidate', candidate: tagCandidate })
    expect(state.direct).toHaveLength(2)
    expect(state.dirty).toBe(true)

    state = shareAccessReducer(state, {
      type: 'set_level',
      personId: personCandidate.id,
      level: 'contribute',
    })
    expect(state.direct[0]?.level).toBe('contribute')
    expect(state.direct[1]?.level).toBe('comment')

    state = shareAccessReducer(state, {
      type: 'remove_direct',
      targetType: 'person',
      targetId: personCandidate.id,
    })
    expect(state.direct).toHaveLength(1)
    expect(state.direct[0]?.target.type).toBe('tag')
  })

  it('tracks inherits toggle, inherited list visibility, and save completion', () => {
    let state = shareAccessReducer(INITIAL_SHARE_ACCESS_STATE, {
      type: 'set_inherits',
      value: false,
    })
    expect(state.inheritsAccess).toBe(false)
    expect(state.dirty).toBe(true)

    state = shareAccessReducer(state, { type: 'toggle_inherited' })
    expect(state.showInherited).toBe(true)

    state = shareAccessReducer(state, { type: 'save_start' })
    expect(state.saving).toBe(true)

    state = shareAccessReducer(state, { type: 'save_done' })
    expect(state.saving).toBe(false)
    expect(state.dirty).toBe(false)
  })
})
