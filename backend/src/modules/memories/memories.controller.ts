import type { MemoriesService } from './memories.service'
import type {
  ListMemoriesQuery,
  ListMemoriesResult,
  MemoriesSortMode,
  MemoryCover,
  MemoryDetail,
  MemoryEmotion,
  MemoryMention,
  MemoryYearCount,
  OnThisDayQuery,
  OnThisDayResult,
  PersonMemoriesFilter,
  PersonMemoriesResult,
  UpdateMemoryInput,
} from './memories.types'

export interface CreateMemoryBody {
  readonly folderId: string
  readonly title: string
  readonly description?: string | null | undefined
  readonly happenedAt?: string | null | undefined
  readonly place?: string | null | undefined
  readonly emotion?: MemoryEmotion | null | undefined
  readonly mentionPersonIds?: readonly string[] | undefined
}

export class MemoriesController {
  constructor(private readonly service: MemoriesService) {}

  listOwned = (accountId: string, query: ListMemoriesQuery): Promise<ListMemoriesResult> =>
    this.service.listOwned(accountId, query)

  listYears = (
    accountId: string,
    folderId?: string,
  ): Promise<{ readonly items: readonly MemoryYearCount[] }> =>
    this.service.listYears(accountId, folderId)

  listForPerson = (
    viewerUserId: string,
    accountId: string,
    personId: string,
    query: {
      readonly sharedBy: PersonMemoriesFilter
      readonly limit: number
      readonly cursor?: string | undefined
    },
  ): Promise<PersonMemoriesResult> =>
    this.service.listForPerson(viewerUserId, accountId, personId, query)

  onThisDay = (
    viewerUserId: string,
    accountId: string,
    query: OnThisDayQuery,
  ): Promise<OnThisDayResult> => this.service.onThisDay(viewerUserId, accountId, query)

  listInFolder = (
    userId: string,
    folderId: string,
    query: {
      readonly sort: MemoriesSortMode
      readonly limit: number
      readonly cursor?: string | undefined
    },
  ): Promise<ListMemoriesResult> => this.service.listInFolder(userId, folderId, query)

  getById = (userId: string, accountId: string, memoryId: string): Promise<MemoryDetail> =>
    this.service.getById(userId, memoryId, accountId)

  create = (
    callerUserId: string,
    accountId: string,
    body: CreateMemoryBody,
  ): Promise<MemoryDetail> =>
    this.service.create(callerUserId, accountId, {
      folderId: body.folderId,
      title: body.title,
      description: body.description ?? null,
      happenedAt: body.happenedAt ?? null,
      place: body.place ?? null,
      emotion: body.emotion ?? null,
      mentionPersonIds: body.mentionPersonIds ?? [],
    })

  update = (
    callerUserId: string,
    accountId: string,
    memoryId: string,
    body: UpdateMemoryInput,
  ): Promise<MemoryDetail> => this.service.update(callerUserId, accountId, memoryId, body)

  remove = (callerUserId: string, accountId: string, memoryId: string): Promise<void> =>
    this.service.remove(callerUserId, accountId, memoryId)

  replaceMentions = (
    callerUserId: string,
    accountId: string,
    memoryId: string,
    personIds: readonly string[],
  ): Promise<{ readonly mentions: readonly MemoryMention[] }> =>
    this.service.replaceMentions(callerUserId, accountId, memoryId, personIds)

  setCover = (
    callerUserId: string,
    accountId: string,
    memoryId: string,
    mediaId: string | null,
  ): Promise<{ readonly cover: MemoryCover | null }> =>
    this.service.setCover(callerUserId, accountId, memoryId, mediaId)
}
