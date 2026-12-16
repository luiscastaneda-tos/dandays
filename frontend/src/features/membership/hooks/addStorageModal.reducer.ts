export type AddonPreviewSnapshot = {
  readonly prorationDate: number
  readonly dueTodayCents: number
  readonly nextChargeAt: string | null
  readonly nextTotalCents: number
  readonly currency: string
  readonly lines: readonly { readonly label: string; readonly amountCents: number }[]
}

export type AddStorageModalState = {
  selectedAddonId: string | null
  previewLoading: boolean
  preview: AddonPreviewSnapshot | null
  previewError: string | null
  submitting: boolean
  submitError: string | null
  paymentFailed: boolean
  requiresActionUrl: string | null
}

export type AddStorageModalAction =
  | { type: 'reset'; initialAddonId: string | null }
  | { type: 'select_addon'; addonId: string }
  | { type: 'preview_start' }
  | { type: 'preview_success'; preview: AddonPreviewSnapshot }
  | { type: 'preview_error'; message: string }
  | { type: 'submit_start' }
  | { type: 'submit_requires_action'; url: string }
  | { type: 'submit_payment_failed'; message: string }
  | { type: 'submit_error'; message: string }
  | { type: 'submit_done' }

export function createInitialAddStorageState(initialAddonId: string | null): AddStorageModalState {
  return {
    selectedAddonId: initialAddonId,
    previewLoading: false,
    preview: null,
    previewError: null,
    submitting: false,
    submitError: null,
    paymentFailed: false,
    requiresActionUrl: null,
  }
}

export function addStorageModalReducer(
  state: AddStorageModalState,
  action: AddStorageModalAction,
): AddStorageModalState {
  switch (action.type) {
    case 'reset':
      return createInitialAddStorageState(action.initialAddonId)
    case 'select_addon':
      return {
        ...state,
        selectedAddonId: action.addonId,
        preview: null,
        previewError: null,
        submitError: null,
        paymentFailed: false,
        requiresActionUrl: null,
      }
    case 'preview_start':
      return {
        ...state,
        previewLoading: true,
        previewError: null,
        submitError: null,
        paymentFailed: false,
      }
    case 'preview_success':
      return {
        ...state,
        previewLoading: false,
        preview: action.preview,
        previewError: null,
      }
    case 'preview_error':
      return {
        ...state,
        previewLoading: false,
        preview: null,
        previewError: action.message,
      }
    case 'submit_start':
      return {
        ...state,
        submitting: true,
        submitError: null,
        paymentFailed: false,
        requiresActionUrl: null,
      }
    case 'submit_requires_action':
      return {
        ...state,
        submitting: false,
        requiresActionUrl: action.url,
      }
    case 'submit_payment_failed':
      return {
        ...state,
        submitting: false,
        paymentFailed: true,
        submitError: action.message,
      }
    case 'submit_error':
      return {
        ...state,
        submitting: false,
        paymentFailed: false,
        submitError: action.message,
      }
    case 'submit_done':
      return {
        ...state,
        submitting: false,
      }
  }
}
