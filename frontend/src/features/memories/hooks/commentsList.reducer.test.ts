import { describe, expect, it } from 'vitest'
import {
  commentsListReducer,
  createInitialCommentsState,
} from '@/features/memories/hooks/commentsList.reducer'
import type { CommentItem } from '@/features/memories/types'

function makeComment(id: string, body: string): CommentItem {
  return {
    id,
    body,
    createdAt: '2026-04-10T10:00:00.000Z',
    author: {
      userId: 'u-1',
      displayName: 'Ana Ruiz',
      avatarUrl: null,
    },
    media: null,
    canDelete: true,
  }
}

describe('commentsListReducer', () => {
  it('appends optimistic comment and confirms it with server copy', () => {
    let state = createInitialCommentsState({ items: [], nextCursor: null })
    const temp = makeComment('temp-1', 'Qué bonita foto')
    const saved = makeComment('real-1', 'Qué bonita foto')

    state = commentsListReducer(state, { type: 'set_draft', value: 'Qué bonita foto' })
    state = commentsListReducer(state, { type: 'optimistic_add', item: temp })
    expect(state.items).toHaveLength(1)
    expect(state.draft).toBe('')
    expect(state.submitting).toBe(true)

    state = commentsListReducer(state, { type: 'confirm_add', tempId: 'temp-1', saved })
    expect(state.submitting).toBe(false)
    expect(state.items[0]?.id).toBe('real-1')
  })

  it('reverts optimistic comment and restores draft on error', () => {
    let state = createInitialCommentsState({ items: [], nextCursor: null })
    const temp = makeComment('temp-2', 'Fallo de red')

    state = commentsListReducer(state, { type: 'optimistic_add', item: temp })
    state = commentsListReducer(state, {
      type: 'revert_add',
      tempId: 'temp-2',
      draft: 'Fallo de red',
      message: 'No pudimos guardar',
    })
    expect(state.items).toHaveLength(0)
    expect(state.draft).toBe('Fallo de red')
    expect(state.error).toBe('No pudimos guardar')
    expect(state.submitting).toBe(false)
  })

  it('appends paginated items and removes deleted comments', () => {
    const first = makeComment('c-1', 'Primero')
    const second = makeComment('c-2', 'Segundo')
    let state = createInitialCommentsState({ items: [first], nextCursor: 'cur-1' })

    state = commentsListReducer(state, { type: 'load_more_start' })
    expect(state.loadingMore).toBe(true)

    state = commentsListReducer(state, {
      type: 'load_more_success',
      items: [second],
      nextCursor: null,
    })
    expect(state.items.map((item) => item.id)).toEqual(['c-1', 'c-2'])
    expect(state.nextCursor).toBeNull()

    state = commentsListReducer(state, { type: 'remove_item', commentId: 'c-1' })
    expect(state.items.map((item) => item.id)).toEqual(['c-2'])
  })
})
