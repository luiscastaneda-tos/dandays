import type {
  PersonRelationFormValue,
  PersonRelationKind,
} from '../../shared/persons/relation-catalog'

export interface StoredRelationPerson {
  readonly id: string
  readonly fullName: string | null
  readonly nickname: string | null
  readonly avatarPath: string | null
  readonly linkedUserId: string | null
  readonly linkedUser: {
    readonly displayName: string
    readonly avatarPath: string | null
  } | null
}

export interface StoredPersonRelation {
  readonly id: string
  readonly accountId: string
  readonly personId: string
  readonly relatedPersonId: string
  readonly kind: PersonRelationKind
  readonly relatedForm: PersonRelationFormValue
  readonly personForm: PersonRelationFormValue
  readonly person: StoredRelationPerson
  readonly relatedPerson: StoredRelationPerson
}

export interface PersonRelationOther {
  readonly personId: string
  readonly nickname: string
  readonly avatarUrl: string | null
  readonly hasAccount: boolean
}

export interface PersonRelationItem {
  readonly relationId: string
  readonly other: PersonRelationOther
  readonly kind: PersonRelationKind
  readonly form: PersonRelationFormValue
  readonly inverseForm: PersonRelationFormValue
}

export interface ListPersonRelationsResult {
  readonly items: readonly PersonRelationItem[]
  readonly count: number
}

export interface CreatePersonRelationInput {
  readonly relatedPersonId: string
  readonly kind: PersonRelationKind
  readonly form: PersonRelationFormValue
  readonly inverseForm: PersonRelationFormValue
}

export interface UpdatePersonRelationInput {
  readonly kind?: PersonRelationKind | undefined
  readonly form?: PersonRelationFormValue | undefined
  readonly inverseForm?: PersonRelationFormValue | undefined
}

export interface StoredUpdatePersonRelationInput {
  readonly kind?: PersonRelationKind | undefined
  readonly relatedForm?: PersonRelationFormValue | undefined
  readonly personForm?: PersonRelationFormValue | undefined
}

export type ListPersonRelationsOutcome =
  | { readonly status: 'ok'; readonly relations: readonly StoredPersonRelation[] }
  | { readonly status: 'person_not_found' }

export type CreatePersonRelationOutcome =
  | { readonly status: 'created'; readonly relation: StoredPersonRelation }
  | { readonly status: 'person_not_found' }
  | { readonly status: 'related_person_not_found' }
  | { readonly status: 'already_exists'; readonly relationId: string }
