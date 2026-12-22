import type { MediaKind } from '@/features/memories/media-validation'
import type { MediaUploadTicket } from '@/features/memories/types'

export type UploadItemStatus = 'invalid' | 'waiting' | 'uploading' | 'done' | 'error'

export type UploadQueueItem = {
  localId: string
  file: File
  name: string
  sizeBytes: number
  kind: MediaKind | null
  mimeType: string
  status: UploadItemStatus
  error: string | null
  ticket: MediaUploadTicket | null
}

export type UploadPhase = 'idle' | 'requesting' | 'uploading' | 'done' | 'quota_exceeded'

export type UploadQueueState = {
  phase: UploadPhase
  items: UploadQueueItem[]
  quotaError: { usedBytes: number; limitBytes: number } | null
  batchError: string | null
  comment: string
  cancelling: boolean
}

export type UploadQueueAction =
  | { type: 'start_batch'; items: UploadQueueItem[]; batchError: string | null }
  | { type: 'assign_tickets'; assignments: ReadonlyMap<string, MediaUploadTicket> }
  | { type: 'quota_exceeded'; usedBytes: number; limitBytes: number }
  | { type: 'request_failed'; message: string }
  | { type: 'item_uploading'; localId: string; ticket?: MediaUploadTicket }
  | { type: 'item_done'; localId: string }
  | { type: 'item_error'; localId: string; message: string }
  | { type: 'set_comment'; value: string }
  | { type: 'cancel_start' }
  | { type: 'reset' }

export const INITIAL_UPLOAD_QUEUE_STATE: UploadQueueState = {
  phase: 'idle',
  items: [],
  quotaError: null,
  batchError: null,
  comment: '',
  cancelling: false,
}

function computePhase(items: readonly UploadQueueItem[], currentPhase: UploadPhase): UploadPhase {
  if (currentPhase === 'quota_exceeded') {
    return currentPhase
  }
  const hasActive = items.some((item) => item.status === 'waiting' || item.status === 'uploading')
  return hasActive ? 'uploading' : 'done'
}

export function mediaUploadQueueReducer(
  state: UploadQueueState,
  action: UploadQueueAction,
): UploadQueueState {
  switch (action.type) {
    case 'start_batch': {
      const hasValid = action.items.some((item) => item.status === 'waiting')
      return {
        phase: hasValid ? 'requesting' : 'done',
        items: action.items,
        quotaError: null,
        batchError: action.batchError,
        comment: '',
        cancelling: false,
      }
    }
    case 'assign_tickets': {
      const items = state.items.map((item) => {
        const ticket = action.assignments.get(item.localId)
        return ticket === undefined ? item : { ...item, ticket }
      })
      return {
        ...state,
        phase: computePhase(items, 'uploading'),
        items,
        batchError: null,
      }
    }
    case 'quota_exceeded':
      return {
        ...state,
        phase: 'quota_exceeded',
        quotaError: { usedBytes: action.usedBytes, limitBytes: action.limitBytes },
        batchError: null,
      }
    case 'request_failed':
      return {
        ...state,
        phase: 'done',
        batchError: action.message,
        items: state.items.map((item) =>
          item.status === 'waiting' ? { ...item, status: 'error', error: action.message } : item,
        ),
      }
    case 'item_uploading': {
      const items = state.items.map((item) =>
        item.localId === action.localId
          ? {
              ...item,
              status: 'uploading' as const,
              error: null,
              ticket: action.ticket ?? item.ticket,
            }
          : item,
      )
      return { ...state, phase: 'uploading', items }
    }
    case 'item_done': {
      const items = state.items.map((item) =>
        item.localId === action.localId ? { ...item, status: 'done' as const, error: null } : item,
      )
      return { ...state, phase: computePhase(items, state.phase), items }
    }
    case 'item_error': {
      const items = state.items.map((item) =>
        item.localId === action.localId
          ? { ...item, status: 'error' as const, error: action.message }
          : item,
      )
      return { ...state, phase: computePhase(items, state.phase), items }
    }
    case 'set_comment':
      return { ...state, comment: action.value }
    case 'cancel_start':
      return { ...state, cancelling: true }
    case 'reset':
      return INITIAL_UPLOAD_QUEUE_STATE
  }
}

export function uploadQueueCounts(items: readonly UploadQueueItem[]): {
  total: number
  done: number
  pending: number
  failed: number
} {
  let done = 0
  let pending = 0
  let failed = 0
  for (const item of items) {
    if (item.status === 'done') {
      done += 1
    } else if (item.status === 'waiting' || item.status === 'uploading') {
      pending += 1
    } else {
      failed += 1
    }
  }
  return { total: items.length, done, pending, failed }
}
