import { describe, expect, it } from 'vitest'
import {
  INITIAL_UPLOAD_QUEUE_STATE,
  mediaUploadQueueReducer,
  uploadQueueCounts,
  type UploadQueueItem,
} from '@/features/memories/hooks/mediaUploadQueue.reducer'

function fakeItem(id: string, status: UploadQueueItem['status'] = 'waiting'): UploadQueueItem {
  return {
    localId: id,
    file: new File(['abc'], `${id}.jpg`, { type: 'image/jpeg' }),
    name: `${id}.jpg`,
    sizeBytes: 3,
    kind: status === 'invalid' ? null : 'photo',
    mimeType: 'image/jpeg',
    status,
    error: status === 'invalid' ? 'No permitido' : null,
    ticket: null,
  }
}

describe('mediaUploadQueueReducer', () => {
  it('tracks batch lifecycle from requesting to done', () => {
    let state = mediaUploadQueueReducer(INITIAL_UPLOAD_QUEUE_STATE, {
      type: 'start_batch',
      items: [fakeItem('a'), fakeItem('b')],
      batchError: null,
    })
    expect(state.phase).toBe('requesting')

    state = mediaUploadQueueReducer(state, {
      type: 'assign_tickets',
      assignments: new Map([
        ['a', { mediaId: 'm-1', path: 'p/1', uploadUrl: 'https://example.com/1', token: 't-1' }],
        ['b', { mediaId: 'm-2', path: 'p/2', uploadUrl: 'https://example.com/2', token: 't-2' }],
      ]),
    })
    expect(state.phase).toBe('uploading')

    state = mediaUploadQueueReducer(state, { type: 'item_uploading', localId: 'a' })
    state = mediaUploadQueueReducer(state, { type: 'item_done', localId: 'a' })
    expect(state.phase).toBe('uploading')
    expect(uploadQueueCounts(state.items)).toEqual({ total: 2, done: 1, pending: 1, failed: 0 })

    state = mediaUploadQueueReducer(state, { type: 'item_error', localId: 'b', message: 'Error' })
    expect(state.phase).toBe('done')
    expect(uploadQueueCounts(state.items)).toEqual({ total: 2, done: 1, pending: 0, failed: 1 })
  })

  it('switches to quota_exceeded on PLAN_LIMIT_REACHED', () => {
    let state = mediaUploadQueueReducer(INITIAL_UPLOAD_QUEUE_STATE, {
      type: 'start_batch',
      items: [fakeItem('a')],
      batchError: null,
    })
    state = mediaUploadQueueReducer(state, {
      type: 'quota_exceeded',
      usedBytes: 900,
      limitBytes: 1000,
    })
    expect(state.phase).toBe('quota_exceeded')
    expect(state.quotaError).toEqual({ usedBytes: 900, limitBytes: 1000 })
  })

  it('stores and clears the optional batch comment', () => {
    let state = mediaUploadQueueReducer(INITIAL_UPLOAD_QUEUE_STATE, {
      type: 'set_comment',
      value: 'Foto del paseo',
    })
    expect(state.comment).toBe('Foto del paseo')

    state = mediaUploadQueueReducer(state, {
      type: 'start_batch',
      items: [fakeItem('a')],
      batchError: null,
    })
    expect(state.comment).toBe('')
  })
})
