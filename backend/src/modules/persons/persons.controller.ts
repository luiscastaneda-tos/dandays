import type { AvatarUploadRequest } from '../../shared/storage/avatar'
import type { SignedUpload } from '../../shared/storage/file-storage'
import type {
  ListPersonsQuery,
  ListPersonsResult,
  Person,
  PersonsGraph,
  PersonLifeStatus,
  PersonsGraphQuery,
  PersonsService,
  UpcomingBirthdayItem,
  UpcomingBirthdaysQuery,
  UpdatePersonInput,
} from './persons.service'

export interface CreatePersonBody {
  readonly fullName?: string | null | undefined
  readonly nickname?: string | null | undefined
  readonly relationship?: string | null | undefined
  readonly birthday?: string | null | undefined
  readonly lifeStatus?: PersonLifeStatus | undefined
  readonly phone?: string | null | undefined
  readonly email?: string | null | undefined
  readonly avatarPath?: string | null | undefined
  readonly tagIds?: readonly string[] | undefined
}

export class PersonsController {
  constructor(private readonly service: PersonsService) {}

  list = (accountId: string, query: ListPersonsQuery): Promise<ListPersonsResult> =>
    this.service.list(accountId, query)

  upcomingBirthdays = (
    accountId: string,
    query: UpcomingBirthdaysQuery,
  ): Promise<{ readonly items: readonly UpcomingBirthdayItem[] }> =>
    this.service.upcomingBirthdays(accountId, query)

  getGraph = (
    callerUserId: string,
    accountId: string,
    query: PersonsGraphQuery,
  ): Promise<PersonsGraph> => this.service.getGraph(callerUserId, accountId, query)

  getById = (accountId: string, personId: string): Promise<Person> =>
    this.service.getById(accountId, personId)

  create = (accountId: string, body: CreatePersonBody): Promise<Person> =>
    this.service.create(accountId, {
      fullName: body.fullName ?? null,
      nickname: body.nickname ?? null,
      relationship: body.relationship ?? null,
      birthday: body.birthday ?? null,
      lifeStatus: body.lifeStatus ?? 'unknown',
      phone: body.phone ?? null,
      email: body.email ?? null,
      avatarPath: body.avatarPath ?? null,
      tagIds: body.tagIds ?? [],
    })

  update = (accountId: string, personId: string, body: UpdatePersonInput): Promise<Person> =>
    this.service.update(accountId, personId, body)

  remove = (accountId: string, personId: string): Promise<void> =>
    this.service.remove(accountId, personId)

  createAvatarUpload = (accountId: string, body: AvatarUploadRequest): Promise<SignedUpload> =>
    this.service.createAvatarUpload(accountId, body)
}
