'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useReducer, useRef } from 'react'
import { appCopy } from '@/lib/app-copy'
import { routes } from '@/lib/routes'
import { listPersonsPageAction } from '@/features/persons/actions'
import {
  initialPersonsListState,
  personsListReducer,
  type PersonsActiveModal,
} from '@/features/persons/hooks/personsList.reducer'
import { accountFilterToQueryParam } from '@/features/persons/schemas'
import type { PersonsFilters, PersonsListData } from '@/features/persons/types'
import { useToast } from '@/providers/ToastProvider'

const SEARCH_DEBOUNCE_MS = 300

function buildPersonsHref(filters: PersonsFilters): string {
  const params = new URLSearchParams()
  const trimmed = filters.q.trim()
  if (trimmed !== '') {
    params.set('q', trimmed)
  }
  if (filters.tagId !== '') {
    params.set('tag', filters.tagId)
  }
  const accountParam = accountFilterToQueryParam(filters.account)
  if (accountParam !== null) {
    params.set('cuenta', accountParam)
  }
  const query = params.toString()
  return query === '' ? routes.persons : `${routes.persons}?${query}`
}

export function usePersonsList(initialPersons: PersonsListData | null, filters: PersonsFilters) {
  const router = useRouter()
  const toast = useToast()
  const searchTimerRef = useRef<number | null>(null)
  const [state, dispatch] = useReducer(personsListReducer, initialPersonsListState)

  const filterKey = `${filters.q}|${filters.tagId}|${filters.account}`
  const searchValue =
    state.searchDraft?.baseQuery === filters.q ? state.searchDraft.value : filters.q
  const items = state.paged?.key === filterKey ? state.paged.items : (initialPersons?.items ?? [])
  const nextCursor =
    state.paged?.key === filterKey ? state.paged.nextCursor : (initialPersons?.nextCursor ?? null)
  const summary = initialPersons?.summary ?? { total: 0, linked: 0, unlinked: 0 }

  useEffect(() => {
    return () => {
      if (searchTimerRef.current !== null) {
        window.clearTimeout(searchTimerRef.current)
      }
    }
  }, [])

  function cancelPendingSearch() {
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current)
      searchTimerRef.current = null
    }
  }

  function applyFilter(next: Partial<PersonsFilters>) {
    cancelPendingSearch()
    const merged: PersonsFilters = { ...filters, ...next }
    if (next.q !== undefined) {
      dispatch({ type: 'set-search-draft', draft: null })
    }
    router.replace(buildPersonsHref(merged))
  }

  function handleSearchChange(nextValue: string) {
    dispatch({
      type: 'set-search-draft',
      draft: { baseQuery: filters.q, value: nextValue },
    })
    cancelPendingSearch()
    searchTimerRef.current = window.setTimeout(() => {
      searchTimerRef.current = null
      router.replace(buildPersonsHref({ ...filters, q: nextValue }))
    }, SEARCH_DEBOUNCE_MS)
  }

  async function loadMore() {
    if (nextCursor === null || state.loadingMore) {
      return
    }
    dispatch({ type: 'load-more-start' })
    try {
      const result = await listPersonsPageAction({
        q: filters.q,
        tagId: filters.tagId,
        account: filters.account,
        cursor: nextCursor,
      })
      if (!result.ok) {
        dispatch({ type: 'load-more-finish' })
        toast.error(result.error.message)
        return
      }
      dispatch({
        type: 'load-more-success',
        paged: {
          key: filterKey,
          items: [...items, ...result.data.items],
          nextCursor: result.data.nextCursor,
        },
      })
    } catch {
      dispatch({ type: 'load-more-finish' })
      toast.error(appCopy.errors.unexpected)
    }
  }

  function handleTagsMutated(deletedTagId?: string) {
    dispatch({ type: 'clear-paged' })
    if (deletedTagId !== undefined && deletedTagId === filters.tagId) {
      applyFilter({ tagId: '' })
      return
    }
    router.refresh()
  }

  return {
    items,
    nextCursor,
    summary,
    searchValue,
    loadingMore: state.loadingMore,
    activeModal: state.activeModal,
    applyFilter,
    handleSearchChange,
    loadMore,
    setActiveModal: (modal: PersonsActiveModal) => dispatch({ type: 'set-modal', modal }),
    clearPagedAndRefresh: () => {
      dispatch({ type: 'clear-paged' })
      router.refresh()
    },
    handleTagsMutated,
    refresh: () => router.refresh(),
  }
}
