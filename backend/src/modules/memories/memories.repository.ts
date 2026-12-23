import type {
  CreateMemoryOutcome,
  MemoriesSortMode,
  MemoryEmotion,
  MemoryPrivacyGrantInput,
  MemoryUploadMode,
  MemoryViewMode,
  MemoryYearCount,
  PersonMemoriesFilter,
  RemoveMemoryOutcome,
  ReplaceMentionsOutcome,
  SetMemoryCoverOutcome,
  StoredMemoryCard,
  StoredMemoryDetail,
  StoredMemoryWithOwner,
  StoredPersonMemoriesResult,
  UpdateMemoryInput,
  UpdateMemoryOutcome,
} from './memories.types'
import type { DatedMemoryCandidate } from './on-this-day'

export interface ListMemoriesByAccountParams {
  readonly accountId: string
  readonly sort: MemoriesSortMode
  readonly limit: number
  readonly cursor?: string | undefined
  readonly folderIds?: readonly string[] | undefined
  readonly year?: number | undefined
  readonly includeFolderPath: boolean
  readonly includeOwnerAccess: boolean
  readonly viewerUserId?: string | undefined
}

export interface StoredListMemoriesResult {
  readonly items: readonly StoredMemoryCard[]
  readonly nextCursor: string | null
}

export interface CreateMemoryPrivacyParams {
  readonly viewMode: MemoryViewMode
  readonly uploadMode: MemoryUploadMode
  readonly grants: readonly MemoryPrivacyGrantInput[]
  readonly isPublic: boolean
}

export interface CreateMemoryParams {
  readonly accountId: string
  readonly createdByUserId: string
  readonly folderId: string
  readonly title: string
  readonly description: string | null
  readonly happenedAt: string | null
  readonly place: string | null
  readonly emotions: readonly MemoryEmotion[]
  readonly mentionPersonIds: readonly string[]
  readonly privacy?: CreateMemoryPrivacyParams | undefined
}

export interface MemoriesRepository {
  listSubtreeFolderIds(accountId: string, folderId: string): Promise<readonly string[]>
  listYears(accountId: string, folderIds?: readonly string[]): Promise<readonly MemoryYearCount[]>
  listByAccount(params: ListMemoriesByAccountParams): Promise<StoredListMemoriesResult>
  listForPerson(params: {
    readonly viewerUserId: string
    readonly accountId: string
    readonly personId: string
    readonly sharedBy: PersonMemoriesFilter
    readonly limit: number
    readonly cursor?: string | undefined
  }): Promise<StoredPersonMemoriesResult | null>
  listDatedCandidates(
    viewerUserId: string,
    accountId: string,
  ): Promise<readonly DatedMemoryCandidate[]>
  findCardsWithOwner(
    memoryIds: readonly string[],
    viewerAccountId?: string,
  ): Promise<ReadonlyMap<string, StoredMemoryWithOwner>>
  findDetailById(
    memoryId: string,
    viewerUserId: string,
    includeOwnerData: boolean,
  ): Promise<StoredMemoryDetail | null>
  create(params: CreateMemoryParams): Promise<CreateMemoryOutcome>
  update(
    accountId: string,
    memoryId: string,
    input: UpdateMemoryInput,
  ): Promise<UpdateMemoryOutcome>
  remove(accountId: string, memoryId: string): Promise<RemoveMemoryOutcome>
  replaceMentions(
    accountId: string,
    memoryId: string,
    personIds: readonly string[],
  ): Promise<ReplaceMentionsOutcome>
  setCover(
    accountId: string,
    memoryId: string,
    cover: { readonly mediaId: string | null; readonly storageKey: string | null },
  ): Promise<SetMemoryCoverOutcome>
}
