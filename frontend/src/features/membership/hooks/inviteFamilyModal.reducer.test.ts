import { describe, expect, it } from 'vitest'
import {
  INITIAL_INVITE_FAMILY_STATE,
  inviteFamilyModalReducer,
} from '@/features/membership/hooks/inviteFamilyModal.reducer'
import type { InvitablePersonItem } from '@/features/membership/types'

const sampleItems: InvitablePersonItem[] = [
  {
    personId: 'p-1',
    userId: 'u-1',
    displayName: 'Ana Ruiz',
    username: 'ana.ruiz',
    relationship: 'Hermana',
    avatarUrl: null,
    status: 'available',
  },
  {
    personId: 'p-2',
    userId: 'u-2',
    displayName: 'Diego Martínez',
    username: 'diego.mtz',
    relationship: null,
    avatarUrl: null,
    status: 'in_plan',
  },
]

describe('inviteFamilyModalReducer', () => {
  it('handles load lifecycle and clears selection if selected person is no longer available', () => {
    const selected = inviteFamilyModalReducer(INITIAL_INVITE_FAMILY_STATE, {
      type: 'select_person',
      personId: 'p-2',
    })
    expect(selected.selectedPersonId).toBe('p-2')

    const loading = inviteFamilyModalReducer(selected, { type: 'load_start' })
    expect(loading.loading).toBe(true)
    expect(loading.loadError).toBeNull()

    const loaded = inviteFamilyModalReducer(loading, {
      type: 'load_success',
      items: sampleItems,
    })
    expect(loaded.loading).toBe(false)
    expect(loaded.items).toHaveLength(2)
    expect(loaded.selectedPersonId).toBeNull()
  })

  it('preserves selection when selected person remains available', () => {
    const selected = inviteFamilyModalReducer(INITIAL_INVITE_FAMILY_STATE, {
      type: 'select_person',
      personId: 'p-1',
    })
    const loaded = inviteFamilyModalReducer(selected, {
      type: 'load_success',
      items: sampleItems,
    })
    expect(loaded.selectedPersonId).toBe('p-1')
  })

  it('tracks search, submit errors, and reset cleanly', () => {
    const searched = inviteFamilyModalReducer(INITIAL_INVITE_FAMILY_STATE, {
      type: 'set_search',
      value: 'ana',
    })
    expect(searched.search).toBe('ana')

    const submitting = inviteFamilyModalReducer(searched, { type: 'submit_start' })
    expect(submitting.submitting).toBe(true)

    const failed = inviteFamilyModalReducer(submitting, {
      type: 'submit_error',
      message: 'Sin lugares',
    })
    expect(failed.submitting).toBe(false)
    expect(failed.submitError).toBe('Sin lugares')

    const reset = inviteFamilyModalReducer(failed, { type: 'reset' })
    expect(reset).toEqual(INITIAL_INVITE_FAMILY_STATE)
  })
})
