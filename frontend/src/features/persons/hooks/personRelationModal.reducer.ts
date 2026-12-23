import type { PersonRelationForm, PersonRelationKind } from '@/lib/person-relations'
import type { PersonItem, PersonRelationItem } from '@/features/persons/types'

export type RelationTargetPerson = {
  personId: string
  nickname: string
  avatarUrl: string | null
  relationship: string | null
  hasAccount: boolean
}

export type PersonRelationModalStep = 'pick_person' | 'pick_kind'

export type PersonRelationModalState = {
  step: PersonRelationModalStep
  searchQuery: string
  persons: PersonItem[]
  loadingPersons: boolean
  personsError: string | null
  selectedPerson: RelationTargetPerson | null
  selectedKind: PersonRelationKind | null
  selectedForm: PersonRelationForm
  inverseForm: PersonRelationForm
  saving: boolean
  submitError: string | null
  conflictRelationId: string | null
  createPersonOpen: boolean
}

export type PersonRelationModalAction =
  | { type: 'set_search_query'; query: string }
  | { type: 'load_persons_start' }
  | { type: 'load_persons_success'; items: PersonItem[] }
  | { type: 'load_persons_error'; error: string }
  | { type: 'select_person'; person: RelationTargetPerson }
  | { type: 'back_to_person_picker' }
  | { type: 'select_kind_chip'; kind: PersonRelationKind; form: PersonRelationForm }
  | { type: 'set_inverse_form'; inverseForm: PersonRelationForm }
  | { type: 'save_start' }
  | { type: 'save_error'; error: string }
  | { type: 'save_conflict'; relationId: string }
  | { type: 'save_done' }
  | { type: 'open_create_person' }
  | { type: 'close_create_person' }
  | { type: 'person_created'; person: PersonItem }

export function createInitialRelationModalState(input: {
  mode: 'add' | 'edit'
  editingRelation?: PersonRelationItem
  allPersons?: PersonItem[]
}): PersonRelationModalState {
  if (input.mode === 'edit' && input.editingRelation !== undefined) {
    const rel = input.editingRelation
    return {
      step: 'pick_kind',
      searchQuery: '',
      persons: input.allPersons ?? [],
      loadingPersons: false,
      personsError: null,
      selectedPerson: {
        personId: rel.other.personId,
        nickname: rel.other.nickname,
        avatarUrl: rel.other.avatarUrl,
        relationship: null,
        hasAccount: rel.other.hasAccount,
      },
      selectedKind: rel.kind,
      selectedForm: rel.form,
      inverseForm: rel.inverseForm,
      saving: false,
      submitError: null,
      conflictRelationId: null,
      createPersonOpen: false,
    }
  }

  return {
    step: 'pick_person',
    searchQuery: '',
    persons: input.allPersons ?? [],
    loadingPersons: input.allPersons === undefined,
    personsError: null,
    selectedPerson: null,
    selectedKind: null,
    selectedForm: 'n',
    inverseForm: 'n',
    saving: false,
    submitError: null,
    conflictRelationId: null,
    createPersonOpen: false,
  }
}

export function personRelationModalReducer(
  state: PersonRelationModalState,
  action: PersonRelationModalAction,
): PersonRelationModalState {
  switch (action.type) {
    case 'set_search_query':
      return { ...state, searchQuery: action.query }
    case 'load_persons_start':
      return { ...state, loadingPersons: true, personsError: null }
    case 'load_persons_success':
      return {
        ...state,
        loadingPersons: false,
        personsError: null,
        persons: action.items,
      }
    case 'load_persons_error':
      return { ...state, loadingPersons: false, personsError: action.error }
    case 'select_person':
      return {
        ...state,
        step: 'pick_kind',
        selectedPerson: action.person,
        submitError: null,
        conflictRelationId: null,
      }
    case 'back_to_person_picker':
      return {
        ...state,
        step: 'pick_person',
        submitError: null,
        conflictRelationId: null,
      }
    case 'select_kind_chip':
      return {
        ...state,
        selectedKind: action.kind,
        selectedForm: action.form,
        inverseForm: state.selectedKind === action.kind ? state.inverseForm : 'n',
        submitError: null,
        conflictRelationId: null,
      }
    case 'set_inverse_form':
      return { ...state, inverseForm: action.inverseForm }
    case 'save_start':
      return { ...state, saving: true, submitError: null, conflictRelationId: null }
    case 'save_error':
      return { ...state, saving: false, submitError: action.error }
    case 'save_conflict':
      return { ...state, saving: false, conflictRelationId: action.relationId, submitError: null }
    case 'save_done':
      return { ...state, saving: false }
    case 'open_create_person':
      return { ...state, createPersonOpen: true }
    case 'close_create_person':
      return { ...state, createPersonOpen: false }
    case 'person_created':
      return {
        ...state,
        createPersonOpen: false,
        persons: [action.person, ...state.persons],
        step: 'pick_kind',
        selectedPerson: {
          personId: action.person.id,
          nickname: action.person.displayName,
          avatarUrl: action.person.avatarUrl,
          relationship: action.person.relationship,
          hasAccount: action.person.linkedUser !== null,
        },
        submitError: null,
        conflictRelationId: null,
      }
  }
}
