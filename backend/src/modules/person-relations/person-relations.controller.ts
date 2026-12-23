import type { PersonRelationsService } from './person-relations.service'
import type {
  CreatePersonRelationInput,
  ListPersonRelationsResult,
  PersonRelationItem,
  UpdatePersonRelationInput,
} from './person-relations.types'

export class PersonRelationsController {
  constructor(private readonly service: PersonRelationsService) {}

  list = (accountId: string, personId: string): Promise<ListPersonRelationsResult> =>
    this.service.list(accountId, personId)

  create = (
    accountId: string,
    personId: string,
    body: CreatePersonRelationInput,
  ): Promise<PersonRelationItem> => this.service.create(accountId, personId, body)

  update = (
    accountId: string,
    personId: string,
    relationId: string,
    body: UpdatePersonRelationInput,
  ): Promise<PersonRelationItem> => this.service.update(accountId, personId, relationId, body)

  remove = (accountId: string, personId: string, relationId: string): Promise<void> =>
    this.service.remove(accountId, personId, relationId)
}
