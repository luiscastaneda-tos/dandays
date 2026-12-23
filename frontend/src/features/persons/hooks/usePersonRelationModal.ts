'use client'

import { useEffect, useMemo, useReducer } from 'react'
import {
  getRelationLabel,
  type PersonRelationForm,
  type PersonRelationKind,
} from '@/lib/person-relations'
import { personsCopy } from '@/features/persons/copy'
import {
  createInitialRelationModalState,
  personRelationModalReducer,
  type RelationTargetPerson,
} from '@/features/persons/hooks/personRelationModal.reducer'
import {
  createPersonRelationAction,
  listPersonsForRelationAction,
  updatePersonRelationAction,
} from '@/features/persons/relation-actions'
import type { PersonItem, PersonRelationItem } from '@/features/persons/types'
import { useToast } from '@/providers/ToastProvider'

type UsePersonRelationModalArgs = {
  open: boolean
  mode: 'add' | 'edit'
  personId: string
  personName: string
  existingRelations: PersonRelationItem[]
  editingRelation?: PersonRelationItem
  allPersons?: PersonItem[]
  onSaved: (relation: PersonRelationItem, isEdit: boolean) => void
  onSwitchToEdit: (relation: PersonRelationItem) => void
  onPersonCreated?: (person: PersonItem) => void
}

export function usePersonRelationModal({
  open,
  mode,
  personId,
  personName,
  existingRelations,
  editingRelation,
  allPersons,
  onSaved,
  onSwitchToEdit,
  onPersonCreated,
}: UsePersonRelationModalArgs) {
  const toast = useToast()
  const { relations: copy } = personsCopy
  const [state, dispatch] = useReducer(
    personRelationModalReducer,
    { mode, editingRelation, allPersons },
    createInitialRelationModalState,
  )

  useEffect(() => {
    if (!open || mode !== 'add' || allPersons !== undefined) {
      return
    }
    let active = true
    dispatch({ type: 'load_persons_start' })
    void listPersonsForRelationAction('')
      .then((res) => {
        if (!active) {
          return
        }
        if (!res.ok) {
          dispatch({ type: 'load_persons_error', error: res.error.message })
          return
        }
        dispatch({
          type: 'load_persons_success',
          items: res.data.items,
        })
      })
      .catch(() => {
        if (active) {
          dispatch({ type: 'load_persons_error', error: copy.modalPersonsLoadError })
        }
      })

    return () => {
      active = false
    }
  }, [allPersons, copy.modalPersonsLoadError, mode, open])

  const existingByOtherId = useMemo(
    () => new Map(existingRelations.map((item) => [item.other.personId, item])),
    [existingRelations],
  )

  const otherPersons = useMemo(
    () => state.persons.filter((candidate) => candidate.id !== personId),
    [personId, state.persons],
  )

  const filteredCandidates = useMemo(() => {
    const q = state.searchQuery.trim().toLowerCase()
    if (q === '') {
      return otherPersons
    }
    return otherPersons.filter((candidate) => {
      const name = candidate.displayName.toLowerCase()
      const fullName = (candidate.fullName ?? '').toLowerCase()
      const nick = (candidate.nickname ?? '').toLowerCase()
      const rel = (candidate.relationship ?? '').toLowerCase()
      const username = (candidate.linkedUser?.username ?? '').toLowerCase()
      return (
        name.includes(q) ||
        fullName.includes(q) ||
        nick.includes(q) ||
        rel.includes(q) ||
        username.includes(q)
      )
    })
  }, [otherPersons, state.searchQuery])

  async function handleRetryLoadPersons() {
    dispatch({ type: 'load_persons_start' })
    try {
      const res = await listPersonsForRelationAction('')
      if (!res.ok) {
        dispatch({ type: 'load_persons_error', error: res.error.message })
        return
      }
      dispatch({
        type: 'load_persons_success',
        items: res.data.items,
      })
    } catch {
      dispatch({ type: 'load_persons_error', error: copy.modalPersonsLoadError })
    }
  }

  async function handleSave() {
    if (state.selectedPerson === null || state.selectedKind === null || state.saving) {
      return
    }
    dispatch({ type: 'save_start' })
    try {
      if (mode === 'edit' && editingRelation !== undefined) {
        const res = await updatePersonRelationAction(personId, editingRelation.relationId, {
          kind: state.selectedKind,
          form: state.selectedForm,
          inverseForm: state.inverseForm,
        })
        if (!res.ok) {
          dispatch({ type: 'save_error', error: res.error.message })
          return
        }
        toast.success(copy.toastUpdated)
        dispatch({ type: 'save_done' })
        onSaved(res.data, true)
        return
      }

      const res = await createPersonRelationAction(personId, {
        relatedPersonId: state.selectedPerson.personId,
        kind: state.selectedKind,
        form: state.selectedForm,
        inverseForm: state.inverseForm,
      })
      if (!res.ok) {
        dispatch({ type: 'save_error', error: res.error.message })
        return
      }
      if (res.data.status === 'exists') {
        dispatch({ type: 'save_conflict', relationId: res.data.relationId })
        return
      }
      const label = getRelationLabel(res.data.relation.kind, res.data.relation.form)
      toast.success(copy.toastSaved(res.data.relation.other.nickname, label, personName))
      dispatch({ type: 'save_done' })
      onSaved(res.data.relation, false)
    } catch {
      dispatch({ type: 'save_error', error: copy.saveFailed })
    }
  }

  function handleOpenConflictEdit() {
    if (state.conflictRelationId === null) {
      return
    }
    const existing =
      existingRelations.find((item) => item.relationId === state.conflictRelationId) ??
      (state.selectedPerson !== null
        ? existingByOtherId.get(state.selectedPerson.personId)
        : undefined)
    if (existing !== undefined) {
      onSwitchToEdit(existing)
    }
  }

  return {
    state,
    existingByOtherId,
    otherPersons,
    filteredCandidates,
    handleRetryLoadPersons,
    handleSave,
    handleOpenConflictEdit,
    setSearchQuery: (query: string) => dispatch({ type: 'set_search_query', query }),
    selectPerson: (person: RelationTargetPerson) => dispatch({ type: 'select_person', person }),
    backToPersonPicker: () => dispatch({ type: 'back_to_person_picker' }),
    selectKindChip: (kind: PersonRelationKind, form: PersonRelationForm) =>
      dispatch({ type: 'select_kind_chip', kind, form }),
    setInverseForm: (inverseForm: PersonRelationForm) =>
      dispatch({ type: 'set_inverse_form', inverseForm }),
    openCreatePerson: () => dispatch({ type: 'open_create_person' }),
    closeCreatePerson: () => dispatch({ type: 'close_create_person' }),
    handlePersonCreated: (person: PersonItem) => {
      dispatch({ type: 'person_created', person })
      onPersonCreated?.(person)
    },
  }
}
