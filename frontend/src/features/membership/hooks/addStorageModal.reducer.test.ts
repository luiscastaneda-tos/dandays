import { describe, expect, it } from 'vitest'
import {
  addStorageModalReducer,
  createInitialAddStorageState,
  type AddonPreviewSnapshot,
} from '@/features/membership/hooks/addStorageModal.reducer'

const samplePreview: AddonPreviewSnapshot = {
  prorationDate: 1765900000,
  dueTodayCents: 2900,
  nextChargeAt: '2027-01-12T00:00:00.000Z',
  nextTotalCents: 138000,
  currency: 'mxn',
  lines: [
    { label: 'Familiar', amountCents: 99000 },
    { label: '+50 GB', amountCents: 39000 },
  ],
}

describe('addStorageModalReducer', () => {
  it('handles preview lifecycle and clears stale preview on addon change', () => {
    const initial = createInitialAddStorageState('addon-1')
    const loading = addStorageModalReducer(initial, { type: 'preview_start' })
    expect(loading.previewLoading).toBe(true)

    const loaded = addStorageModalReducer(loading, {
      type: 'preview_success',
      preview: samplePreview,
    })
    expect(loaded.previewLoading).toBe(false)
    expect(loaded.preview).toEqual(samplePreview)

    const switched = addStorageModalReducer(loaded, {
      type: 'select_addon',
      addonId: 'addon-2',
    })
    expect(switched.selectedAddonId).toBe('addon-2')
    expect(switched.preview).toBeNull()
  })

  it('tracks 3D Secure requires_action and payment failure states cleanly', () => {
    const initial = createInitialAddStorageState('addon-1')
    const submitting = addStorageModalReducer(initial, { type: 'submit_start' })
    expect(submitting.submitting).toBe(true)

    const requiresAction = addStorageModalReducer(submitting, {
      type: 'submit_requires_action',
      url: 'https://invoice.stripe.com/confirm',
    })
    expect(requiresAction.submitting).toBe(false)
    expect(requiresAction.requiresActionUrl).toBe('https://invoice.stripe.com/confirm')

    const failed = addStorageModalReducer(submitting, {
      type: 'submit_payment_failed',
      message: 'Tarjeta rechazada',
    })
    expect(failed.paymentFailed).toBe(true)
    expect(failed.submitError).toBe('Tarjeta rechazada')
  })
})
