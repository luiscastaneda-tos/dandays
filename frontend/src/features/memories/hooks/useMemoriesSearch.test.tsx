import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SearchResponseData } from '@/features/memories/types'

const mockRouterReplace = vi.fn()
const mockToastError = vi.fn()
const mockSearchMemoriesAction = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockRouterReplace }),
}))

vi.mock('@/providers/ToastProvider', () => ({
  useToast: () => ({
    show: vi.fn(),
    success: vi.fn(),
    error: mockToastError,
    info: vi.fn(),
    dismiss: vi.fn(),
  }),
}))

vi.mock('@/features/memories/social-actions', () => ({
  searchMemoriesAction: (...args: unknown[]) => mockSearchMemoriesAction(...args),
}))

import {
  MEMORIES_SEARCH_MAX_LENGTH,
  useMemoriesSearch,
} from '@/features/memories/hooks/useMemoriesSearch'

const EMPTY_SEARCH_DATA: SearchResponseData = {
  query: 'abuela',
  scope: 'all',
  folders: { items: [], hasMore: false },
  memories: { items: [], nextCursor: null },
  otherScopeHasResults: false,
}

describe('useMemoriesSearch', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('runs a single server action without router.replace and clamps input to 80 chars', async () => {
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState').mockImplementation(() => {})
    mockSearchMemoriesAction.mockResolvedValue({ ok: true, data: EMPTY_SEARCH_DATA })

    const { result } = renderHook(() =>
      useMemoriesSearch({
        initialQuery: 'abuela',
        initialScope: 'all',
        initialStatus: 'ok',
        initialData: EMPTY_SEARCH_DATA,
      }),
    )

    const longInput = 'a'.repeat(120)
    act(() => {
      result.current.handleInputChange(longInput)
    })

    expect(result.current.inputValue).toHaveLength(MEMORIES_SEARCH_MAX_LENGTH)

    await act(async () => {
      vi.advanceTimersByTime(300)
      await Promise.resolve()
    })

    expect(mockSearchMemoriesAction).toHaveBeenCalledTimes(1)
    expect(mockSearchMemoriesAction).toHaveBeenCalledWith({
      query: 'a'.repeat(MEMORIES_SEARCH_MAX_LENGTH),
      scope: 'all',
    })
    expect(mockRouterReplace).not.toHaveBeenCalled()
    expect(replaceStateSpy).toHaveBeenCalledTimes(1)
    replaceStateSpy.mockRestore()
  })

  it('recovers refining and loadingMore states when server actions reject', async () => {
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState').mockImplementation(() => {})
    mockSearchMemoriesAction.mockRejectedValueOnce(new Error('network'))

    const initialWithCursor: SearchResponseData = {
      query: 'abuela',
      scope: 'all',
      folders: { items: [], hasMore: false },
      memories: { items: [], nextCursor: 'cursor-1' },
      otherScopeHasResults: false,
    }

    const { result } = renderHook(() =>
      useMemoriesSearch({
        initialQuery: 'abuela',
        initialScope: 'all',
        initialStatus: 'ok',
        initialData: initialWithCursor,
      }),
    )

    await act(async () => {
      result.current.handleScopeChange('mine')
      await Promise.resolve()
    })

    expect(result.current.state.refining).toBe(false)
    expect(result.current.state.status).toBe('error')

    mockSearchMemoriesAction.mockResolvedValueOnce({ ok: true, data: initialWithCursor })
    await act(async () => {
      result.current.handleRetry()
      await Promise.resolve()
    })
    expect(result.current.state.status).toBe('ready')

    mockSearchMemoriesAction.mockRejectedValueOnce(new Error('network'))
    await act(async () => {
      await result.current.handleLoadMore()
    })

    expect(result.current.state.loadingMore).toBe(false)
    expect(mockToastError).toHaveBeenCalledTimes(1)
    replaceStateSpy.mockRestore()
  })

  it('cancels a pending debounced search when changing scope immediately', async () => {
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState').mockImplementation(() => {})
    mockSearchMemoriesAction.mockResolvedValue({
      ok: true,
      data: { ...EMPTY_SEARCH_DATA, query: 'navidad', scope: 'mine' },
    })

    const { result } = renderHook(() =>
      useMemoriesSearch({
        initialQuery: 'abuela',
        initialScope: 'all',
        initialStatus: 'ok',
        initialData: EMPTY_SEARCH_DATA,
      }),
    )

    act(() => {
      result.current.handleInputChange('navidad')
    })

    await act(async () => {
      result.current.handleScopeChange('mine')
      await Promise.resolve()
    })

    await act(async () => {
      vi.advanceTimersByTime(500)
      await Promise.resolve()
    })

    expect(mockSearchMemoriesAction).toHaveBeenCalledTimes(1)
    expect(mockSearchMemoriesAction).toHaveBeenCalledWith({
      query: 'navidad',
      scope: 'mine',
    })
    replaceStateSpy.mockRestore()
  })
})
