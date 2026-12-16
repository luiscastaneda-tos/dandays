import { describe, expect, it } from 'vitest'
import {
  createInitialMemoriesSearchState,
  memoriesSearchReducer,
} from '@/features/memories/hooks/memoriesSearch.reducer'
import type { SearchResponseData } from '@/features/memories/types'

function sampleData(query: string, scope: 'all' | 'mine' | 'shared'): SearchResponseData {
  return {
    query,
    scope,
    folders: { items: [], hasMore: false },
    memories: { items: [], nextCursor: null },
    otherScopeHasResults: false,
  }
}

describe('memoriesSearchReducer', () => {
  it('keeps previous results dimmed while refining and discards stale responses', () => {
    const initial = createInitialMemoriesSearchState({
      query: 'abue',
      scope: 'all',
      initialStatus: 'ok',
      initialData: sampleData('abue', 'all'),
    })

    const refining = memoriesSearchReducer(initial, {
      type: 'search_start',
      query: 'abuela',
      scope: 'all',
    })
    expect(refining.refining).toBe(true)
    expect(refining.data?.query).toBe('abue')

    const stale = memoriesSearchReducer(refining, {
      type: 'search_success',
      query: 'abue',
      scope: 'all',
      data: sampleData('abue', 'all'),
    })
    expect(stale).toBe(refining)

    const fresh = memoriesSearchReducer(refining, {
      type: 'search_success',
      query: 'abuela',
      scope: 'all',
      data: sampleData('abuela', 'all'),
    })
    expect(fresh.refining).toBe(false)
    expect(fresh.status).toBe('ready')
    expect(fresh.data?.query).toBe('abuela')
  })

  it('ignores stale error responses from earlier queries', () => {
    const initial = createInitialMemoriesSearchState({
      query: 'abuela',
      scope: 'mine',
      initialStatus: 'ok',
      initialData: sampleData('abuela', 'mine'),
    })
    const staleError = memoriesSearchReducer(initial, {
      type: 'search_error',
      query: 'otra',
      scope: 'mine',
    })
    expect(staleError.status).toBe('ready')
  })
})
