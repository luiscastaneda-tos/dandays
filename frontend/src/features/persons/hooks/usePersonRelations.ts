'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useReducer } from 'react'
import {
  getRelationDefinition,
  PERSON_RELATION_GROUPS,
  type PersonRelationGroupKey,
} from '@/lib/person-relations'
import { personsCopy } from '@/features/persons/copy'
import {
  createInitialPersonRelationsState,
  personRelationsReducer,
  type PersonRelationsViewMode,
} from '@/features/persons/hooks/personRelations.reducer'
import {
  deletePersonRelationAction,
  listPersonRelationsAction,
} from '@/features/persons/relation-actions'
import type { PersonRelationItem } from '@/features/persons/types'
import { useToast } from '@/providers/ToastProvider'

const VIEW_MODE_STORAGE_KEY = 'dandays:person-relations-view'
const COMPACT_RELATIONS_LIMIT = 5

type GroupedPersonRelations = {
  group: { readonly key: PersonRelationGroupKey; readonly label: string }
  items: PersonRelationItem[]
}

type UsePersonRelationsArgs = {
  personId: string
  initialRelations: PersonRelationItem[]
  initialError?: boolean
}

export function usePersonRelations({
  personId,
  initialRelations,
  initialError = false,
}: UsePersonRelationsArgs) {
  const router = useRouter()
  const toast = useToast()
  const { relations: copy } = personsCopy
  const [state, dispatch] = useReducer(
    personRelationsReducer,
    createInitialPersonRelationsState(initialRelations, initialError ? copy.loadErrorTitle : null),
  )

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY)
      if (saved === 'list' || saved === 'graph') {
        dispatch({ type: 'set_view_mode', viewMode: saved })
      }
    } catch {
      return
    }
  }, [])

  const changeViewMode = useCallback((nextMode: PersonRelationsViewMode) => {
    dispatch({ type: 'set_view_mode', viewMode: nextMode })
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, nextMode)
    } catch {
      return
    }
  }, [])

  const toggleListExpanded = useCallback(() => {
    dispatch({ type: 'toggle_list_expanded' })
  }, [])

  const setListExpanded = useCallback((expanded: boolean) => {
    dispatch({ type: 'set_list_expanded', expanded })
  }, [])

  const openAdd = useCallback(() => dispatch({ type: 'open_add' }), [])
  const openEdit = useCallback(
    (relation: PersonRelationItem) => dispatch({ type: 'open_edit', relation }),
    [],
  )
  const openDelete = useCallback(
    (relation: PersonRelationItem) => dispatch({ type: 'open_delete', relation }),
    [],
  )
  const closeModal = useCallback(() => dispatch({ type: 'close_modal' }), [])

  const handleSaved = useCallback(
    (relation: PersonRelationItem) => {
      dispatch({ type: 'upsert_relation', relation })
      router.refresh()
    },
    [router],
  )

  const handlePersonCreated = useCallback(() => {
    router.refresh()
  }, [router])

  async function handleRetry() {
    dispatch({ type: 'reload_start' })
    try {
      const res = await listPersonRelationsAction(personId)
      if (!res.ok) {
        dispatch({ type: 'reload_error', error: res.error.message })
        return
      }
      dispatch({ type: 'reload_success', items: res.data.items })
    } catch {
      dispatch({ type: 'reload_error', error: copy.loadErrorTitle })
    }
  }

  async function handleConfirmDelete() {
    if (state.modal?.type !== 'delete' || state.pending) {
      return
    }
    const target = state.modal.relation
    dispatch({ type: 'set_pending', pending: true })
    try {
      const res = await deletePersonRelationAction(
        personId,
        target.relationId,
        target.other.personId,
      )
      if (!res.ok) {
        toast.error(res.error.message)
        dispatch({ type: 'set_pending', pending: false })
        return
      }
      toast.success(copy.toastDeleted)
      dispatch({ type: 'remove_relation', relationId: target.relationId })
      router.refresh()
    } catch {
      toast.error(copy.deleteFailed)
      dispatch({ type: 'set_pending', pending: false })
    }
  }

  const groupedItems = useMemo<GroupedPersonRelations[]>(() => {
    return PERSON_RELATION_GROUPS.map((group) => ({
      group,
      items: state.items.filter((item) => getRelationDefinition(item.kind).group === group.key),
    })).filter((entry) => entry.items.length > 0)
  }, [state.items])

  const visibleGroupedItems = useMemo<GroupedPersonRelations[]>(() => {
    if (state.listExpanded || state.items.length <= COMPACT_RELATIONS_LIMIT) {
      return groupedItems
    }
    let remainingBudget = COMPACT_RELATIONS_LIMIT
    const sliced: GroupedPersonRelations[] = []
    for (const entry of groupedItems) {
      if (remainingBudget <= 0) {
        break
      }
      const slice = entry.items.slice(0, remainingBudget)
      if (slice.length > 0) {
        sliced.push({ group: entry.group, items: slice })
        remainingBudget -= slice.length
      }
    }
    return sliced
  }, [groupedItems, state.items.length, state.listExpanded])

  const hasMoreInList = state.items.length > COMPACT_RELATIONS_LIMIT
  const remainingInList = Math.max(0, state.items.length - COMPACT_RELATIONS_LIMIT)

  return {
    items: state.items,
    viewMode: state.viewMode,
    listExpanded: state.listExpanded,
    modal: state.modal,
    pending: state.pending,
    error: state.error,
    visibleGroupedItems,
    hasMoreInList,
    remainingInList,
    changeViewMode,
    toggleListExpanded,
    setListExpanded,
    openAdd,
    openEdit,
    openDelete,
    closeModal,
    handleSaved,
    handlePersonCreated,
    handleRetry,
    handleConfirmDelete,
  }
}

export type UsePersonRelationsReturn = ReturnType<typeof usePersonRelations>
