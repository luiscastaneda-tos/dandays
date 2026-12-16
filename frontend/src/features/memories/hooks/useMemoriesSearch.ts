'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useReducer, useRef, useState, useTransition } from 'react'
import { appCopy } from '@/lib/app-copy'
import { routes, type MemoriesSearchScopeParam } from '@/lib/routes'
import {
  createInitialMemoriesSearchState,
  memoriesSearchReducer,
} from '@/features/memories/hooks/memoriesSearch.reducer'
import { searchMemoriesAction } from '@/features/memories/social-actions'
import type { SearchResponseData, SearchScope } from '@/features/memories/types'
import { useToast } from '@/providers/ToastProvider'

const DEBOUNCE_MS = 300
export const MEMORIES_SEARCH_MAX_LENGTH = 80

function toScopeParam(scope: SearchScope): MemoriesSearchScopeParam | undefined {
  if (scope === 'mine') {
    return 'mios'
  }
  if (scope === 'shared') {
    return 'compartidos'
  }
  return undefined
}

export function useMemoriesSearch(params: {
  initialQuery: string
  initialScope: SearchScope
  initialStatus: 'ok' | 'error'
  initialData: SearchResponseData | null
}) {
  const router = useRouter()
  const toast = useToast()
  const [inputValue, setInputValue] = useState(params.initialQuery)
  const [isPending, startTransition] = useTransition()
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [state, dispatch] = useReducer(
    memoriesSearchReducer,
    {
      query: params.initialQuery,
      scope: params.initialScope,
      initialStatus: params.initialStatus,
      initialData: params.initialData,
    },
    createInitialMemoriesSearchState,
  )

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current)
      }
    }
  }, [])

  const runSearch = useCallback((rawQuery: string, scope: SearchScope) => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    const query = rawQuery.slice(0, MEMORIES_SEARCH_MAX_LENGTH)
    dispatch({ type: 'search_start', query, scope })
    const nextUrl = routes.memoriesSearch(query, toScopeParam(scope))
    window.history.replaceState(null, '', nextUrl)
    void searchMemoriesAction({ query, scope })
      .then((result) => {
        if (!result.ok) {
          dispatch({ type: 'search_error', query, scope })
          return
        }
        dispatch({ type: 'search_success', query, scope, data: result.data })
      })
      .catch(() => {
        dispatch({ type: 'search_error', query, scope })
      })
  }, [])

  function handleInputChange(nextValue: string) {
    const clamped = nextValue.slice(0, MEMORIES_SEARCH_MAX_LENGTH)
    setInputValue(clamped)
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
    }
    const trimmed = clamped.trim()
    if (trimmed === '') {
      startTransition(() => {
        router.replace(routes.memories, { scroll: false })
      })
      return
    }
    if (trimmed.length < 2) {
      return
    }
    timerRef.current = setTimeout(() => {
      runSearch(trimmed, state.activeScope)
    }, DEBOUNCE_MS)
  }

  function handleScopeChange(nextScope: SearchScope) {
    if (nextScope === state.activeScope) {
      return
    }
    const trimmed = inputValue.trim()
    const queryToUse = trimmed.length >= 2 ? trimmed : state.activeQuery
    runSearch(queryToUse, nextScope)
  }

  function handleClear() {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
    }
    setInputValue('')
    startTransition(() => {
      router.replace(routes.memories, { scroll: false })
    })
  }

  function handleRetry() {
    runSearch(state.activeQuery, state.activeScope)
  }

  async function handleLoadMore() {
    const cursor = state.data?.memories.nextCursor ?? null
    if (cursor === null || state.loadingMore) {
      return
    }
    const query = state.activeQuery
    const scope = state.activeScope
    dispatch({ type: 'load_more_start' })
    try {
      const result = await searchMemoriesAction({ query, scope, cursor })
      if (!result.ok) {
        dispatch({ type: 'load_more_error' })
        toast.error(result.error.message)
        return
      }
      dispatch({
        type: 'load_more_success',
        query,
        scope,
        items: result.data.memories.items,
        nextCursor: result.data.memories.nextCursor,
      })
    } catch {
      dispatch({ type: 'load_more_error' })
      toast.error(appCopy.errors.unexpected)
    }
  }

  return {
    inputValue,
    state,
    isBusy: isPending || state.refining || state.status === 'loading',
    showMinCharsHint: inputValue.trim().length === 1,
    handleInputChange,
    handleScopeChange,
    handleClear,
    handleRetry,
    handleLoadMore,
  }
}
