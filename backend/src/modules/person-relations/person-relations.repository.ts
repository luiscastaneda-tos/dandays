import type {
  CreatePersonRelationInput,
  CreatePersonRelationOutcome,
  ListPersonRelationsOutcome,
  StoredPersonRelation,
  StoredUpdatePersonRelationInput,
} from './person-relations.types'

export interface PersonRelationsRepository {
  listForPerson(accountId: string, personId: string): Promise<ListPersonRelationsOutcome>
  create(
    accountId: string,
    personId: string,
    input: CreatePersonRelationInput,
  ): Promise<CreatePersonRelationOutcome>
  findByIdForPerson(
    accountId: string,
    personId: string,
    relationId: string,
  ): Promise<StoredPersonRelation | null>
  update(
    accountId: string,
    relationId: string,
    input: StoredUpdatePersonRelationInput,
  ): Promise<StoredPersonRelation | null>
  remove(accountId: string, personId: string, relationId: string): Promise<boolean>
}
