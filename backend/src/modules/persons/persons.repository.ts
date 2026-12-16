import type {
  CreatePersonInput,
  CreatePersonResult,
  ListPersonsQuery,
  LoadGraphResult,
  RemovePersonResult,
  StoredListPersonsResult,
  StoredPerson,
  UpdatePersonInput,
  UpdatePersonResult,
} from './persons.service'

export interface PersonsRepository {
  listByAccount(accountId: string, query: ListPersonsQuery): Promise<StoredListPersonsResult>
  findById(accountId: string, personId: string): Promise<StoredPerson | null>
  listWithBirthday(accountId: string): Promise<readonly StoredPerson[]>
  loadGraph(
    callerUserId: string,
    accountId: string,
    tagId: string | undefined,
    maxNodes: number,
  ): Promise<LoadGraphResult>
  create(accountId: string, input: CreatePersonInput): Promise<CreatePersonResult>
  update(accountId: string, personId: string, input: UpdatePersonInput): Promise<UpdatePersonResult>
  remove(accountId: string, personId: string): Promise<RemovePersonResult>
}
