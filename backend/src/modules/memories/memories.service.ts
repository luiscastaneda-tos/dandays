import { randomUUID } from 'node:crypto'
import type { AccessResolver } from '../../shared/access/access-resolver'
import { AppError } from '../../shared/errors/app-error'
import { sanitizeMemoryEmotions } from '../../shared/memories/emotions'
import {
  EMPTY_VIEWER_IDENTITY_RESOLVER,
  type ViewerIdentityResolver,
} from '../../shared/persons/viewer-identity-resolver'
import { AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import {
  buildCoverStorageKey,
  COVER_MAX_BYTES,
  extensionForCoverContentType,
  isOwnedCoverStorageKey,
} from '../../shared/storage/cover-rules'
import type { FileStorage } from '../../shared/storage/file-storage'
import { MEDIA_READ_URL_TTL_SECONDS } from '../../shared/storage/media-rules'
import { MemoriesPresenter, sliceMemoryBreadcrumbs } from './memories.presenter'
import type { MemoriesRepository } from './memories.repository'
import type {
  CreateMemoryCoverUploadUrlInput,
  CreateMemoryInput,
  ListMemoriesQuery,
  ListMemoriesResult,
  MemoriesSortMode,
  MemoryCover,
  MemoryCoverUploadUrlResult,
  MemoryDetail,
  MemoryMention,
  MemoryYearCount,
  OnThisDayQuery,
  OnThisDayResult,
  PersonMemoriesFilter,
  PersonMemoriesResult,
  SetMemoryCoverInput,
  UpdateMemoryInput,
} from './memories.types'
import { selectOnThisDay } from './on-this-day'

const COVER_UPLOAD_URL_TTL_SECONDS = 7200

function isFutureDateOnly(dateOnly: string, now: Date): boolean {
  const todayUtc = now.toISOString().slice(0, 10)
  return dateOnly > todayUtc
}

export class MemoriesService {
  private readonly presenter: MemoriesPresenter

  constructor(
    private readonly repository: MemoriesRepository,
    private readonly accessResolver: AccessResolver,
    private readonly memoriesStorage: FileStorage,
    private readonly avatarsStorage: FileStorage,
    private readonly now: () => Date = () => new Date(),
    identityResolver: ViewerIdentityResolver = EMPTY_VIEWER_IDENTITY_RESOLVER,
    private readonly random: () => number = Math.random,
  ) {
    this.presenter = new MemoriesPresenter(memoriesStorage, avatarsStorage, identityResolver)
  }

  async listOwned(accountId: string, query: ListMemoriesQuery): Promise<ListMemoriesResult> {
    let filterFolderIds: readonly string[] | undefined
    if (query.folderId !== undefined) {
      filterFolderIds = await this.repository.listSubtreeFolderIds(accountId, query.folderId)
      if (filterFolderIds.length === 0) {
        return { items: [], nextCursor: null }
      }
    }
    const stored = await this.repository.listByAccount({
      accountId,
      sort: query.sort,
      limit: query.limit,
      cursor: query.cursor,
      folderIds: filterFolderIds,
      year: query.year,
      includeFolderPath: true,
      includeOwnerAccess: true,
    })
    return {
      items: await this.presenter.presentCards(stored.items),
      nextCursor: stored.nextCursor,
    }
  }

  async listYears(
    accountId: string,
    folderId?: string,
  ): Promise<{ readonly items: readonly MemoryYearCount[] }> {
    let filterFolderIds: readonly string[] | undefined
    if (folderId !== undefined) {
      filterFolderIds = await this.repository.listSubtreeFolderIds(accountId, folderId)
      if (filterFolderIds.length === 0) {
        return { items: [] }
      }
    }
    const items = await this.repository.listYears(accountId, filterFolderIds)
    return { items }
  }

  async listForPerson(
    viewerUserId: string,
    accountId: string,
    personId: string,
    query: {
      readonly sharedBy: PersonMemoriesFilter
      readonly limit: number
      readonly cursor?: string | undefined
    },
  ): Promise<PersonMemoriesResult> {
    const stored = await this.repository.listForPerson({
      viewerUserId,
      accountId,
      personId,
      sharedBy: query.sharedBy,
      limit: query.limit,
      cursor: query.cursor,
    })
    if (stored === null) {
      throw new AppError('NOT_FOUND', { resource: 'person' })
    }
    const [cards, owners] = await Promise.all([
      this.presenter.presentCards(stored.items.map((item) => item.card)),
      this.presenter.presentOwners(
        viewerUserId,
        accountId,
        stored.items.map((item) => item.owner),
      ),
    ])
    return {
      items: stored.items.flatMap((item, index) => {
        const card = cards[index]
        const owner = owners[index]
        if (card === undefined || owner === undefined) {
          return []
        }
        return [{ card, sharedBy: item.sharedBy, owner }]
      }),
      counts: stored.counts,
      nextCursor: stored.nextCursor,
    }
  }

  async onThisDay(
    viewerUserId: string,
    accountId: string,
    query: OnThisDayQuery,
  ): Promise<OnThisDayResult> {
    const candidates = await this.repository.listDatedCandidates(viewerUserId, accountId)
    const selection = selectOnThisDay({
      candidates,
      today: query.date,
      excludeId: query.exclude,
      random: this.random,
    })
    if (selection.picks.length === 0) {
      return { match: selection.match, emptyReason: selection.emptyReason, items: [] }
    }
    const hydrated = await this.repository.findCardsWithOwner(
      selection.picks.map((pick) => pick.id),
      accountId,
    )
    const found = selection.picks.flatMap((pick) => {
      const entry = hydrated.get(pick.id)
      return entry === undefined ? [] : [{ pick, entry }]
    })
    const [cards, owners] = await Promise.all([
      this.presenter.presentCards(found.map(({ entry }) => entry.card)),
      this.presenter.presentOwners(
        viewerUserId,
        accountId,
        found.map(({ entry }) => entry.owner),
      ),
    ])
    return {
      match: selection.match,
      emptyReason: selection.emptyReason,
      items: found.flatMap(({ pick, entry }, index) => {
        const card = cards[index]
        const owner = owners[index]
        if (card === undefined || owner === undefined) {
          return []
        }
        return [
          {
            card,
            yearsAgo: pick.yearsAgo,
            isMine: entry.owner.userId === viewerUserId,
            owner,
          },
        ]
      }),
    }
  }

  async listInFolder(
    userId: string,
    folderId: string,
    query: {
      readonly sort: MemoriesSortMode
      readonly limit: number
      readonly cursor?: string | undefined
    },
  ): Promise<ListMemoriesResult> {
    const access = await this.accessResolver.resolveFolder(userId, folderId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'folder' })
    }
    const stored = await this.repository.listByAccount({
      accountId: access.accountId,
      sort: query.sort,
      limit: query.limit,
      cursor: query.cursor,
      folderIds: [folderId],
      includeFolderPath: false,
      includeOwnerAccess: access.role === 'owner',
    })
    return {
      items: await this.presenter.presentCards(stored.items),
      nextCursor: stored.nextCursor,
    }
  }

  async getById(userId: string, memoryId: string, viewerAccountId?: string): Promise<MemoryDetail> {
    const access = await this.accessResolver.resolveMemory(userId, memoryId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    const isOwner = access.role === 'owner'
    const stored = await this.repository.findDetailById(memoryId, userId, isOwner)
    if (stored === null) {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    const chain = await this.accessResolver.getFolderChainRootToLeaf(stored.folder.id)
    const breadcrumbs = sliceMemoryBreadcrumbs(chain, isOwner, access.highestAccessibleFolderId)
    return this.presenter.presentDetail(stored, breadcrumbs, access.role, userId, viewerAccountId)
  }

  async create(
    callerUserId: string,
    accountId: string,
    input: CreateMemoryInput,
  ): Promise<MemoryDetail> {
    if (input.happenedAt !== null && isFutureDateOnly(input.happenedAt, this.now())) {
      throw new AppError('VALIDATION_ERROR', {
        fields: [{ field: 'body.happenedAt', message: 'The date cannot be in the future.' }],
      })
    }
    const outcome = await this.repository.create({
      accountId,
      createdByUserId: callerUserId,
      folderId: input.folderId,
      title: input.title,
      description: input.description,
      happenedAt: input.happenedAt,
      place: input.place,
      emotions: sanitizeMemoryEmotions(input.emotions),
      mentionPersonIds: [...new Set(input.mentionPersonIds)],
    })
    switch (outcome.status) {
      case 'created':
        return this.getById(callerUserId, outcome.memoryId, accountId)
      case 'folder_not_found':
        throw new AppError('NOT_FOUND', { resource: 'folder' })
      case 'invalid_mentions':
        throw new AppError('VALIDATION_ERROR', {
          fields: [
            {
              field: 'body.mentionPersonIds',
              message: 'One or more mentioned persons do not belong to your account.',
            },
          ],
        })
    }
  }

  async update(
    callerUserId: string,
    accountId: string,
    memoryId: string,
    input: UpdateMemoryInput,
  ): Promise<MemoryDetail> {
    await this.assertOwnerAccess(callerUserId, memoryId)
    if (
      input.happenedAt !== undefined &&
      input.happenedAt !== null &&
      isFutureDateOnly(input.happenedAt, this.now())
    ) {
      throw new AppError('VALIDATION_ERROR', {
        fields: [{ field: 'body.happenedAt', message: 'The date cannot be in the future.' }],
      })
    }
    const normalizedInput: UpdateMemoryInput =
      input.emotions === undefined
        ? input
        : { ...input, emotions: sanitizeMemoryEmotions(input.emotions) }
    const outcome = await this.repository.update(accountId, memoryId, normalizedInput)
    switch (outcome.status) {
      case 'updated':
        return this.getById(callerUserId, memoryId, accountId)
      case 'not_found':
        throw new AppError('NOT_FOUND', { resource: 'memory' })
      case 'folder_not_found':
        throw new AppError('NOT_FOUND', { resource: 'folder' })
    }
  }

  async remove(callerUserId: string, accountId: string, memoryId: string): Promise<void> {
    await this.assertOwnerAccess(callerUserId, memoryId)
    const outcome = await this.repository.remove(accountId, memoryId)
    if (outcome.status === 'not_found') {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    for (const storageKey of outcome.storageKeys) {
      await this.memoriesStorage.delete(storageKey)
    }
  }

  async replaceMentions(
    callerUserId: string,
    accountId: string,
    memoryId: string,
    personIds: readonly string[],
  ): Promise<{ readonly mentions: readonly MemoryMention[] }> {
    await this.assertOwnerAccess(callerUserId, memoryId)
    const outcome = await this.repository.replaceMentions(accountId, memoryId, [
      ...new Set(personIds),
    ])
    switch (outcome.status) {
      case 'updated': {
        const avatarPaths = outcome.mentions.flatMap((m) =>
          m.avatarPath === null ? [] : [m.avatarPath],
        )
        const signed = await this.avatarsStorage.createSignedReadUrls(
          avatarPaths,
          AVATAR_READ_URL_TTL_SECONDS,
        )
        return {
          mentions: outcome.mentions.map((mention) => ({
            personId: mention.personId,
            displayName: mention.displayName,
            avatarUrl:
              mention.avatarPath === null ? null : (signed.get(mention.avatarPath) ?? null),
          })),
        }
      }
      case 'not_found':
        throw new AppError('NOT_FOUND', { resource: 'memory' })
      case 'invalid_mentions':
        throw new AppError('VALIDATION_ERROR', {
          fields: [
            {
              field: 'body.personIds',
              message: 'One or more mentioned persons do not belong to your account.',
            },
          ],
        })
    }
  }

  async createCoverUploadUrl(
    callerUserId: string,
    accountId: string,
    memoryId: string,
    input: CreateMemoryCoverUploadUrlInput,
  ): Promise<MemoryCoverUploadUrlResult> {
    await this.assertOwnerAccess(callerUserId, memoryId)
    const extension = extensionForCoverContentType(input.contentType)
    if (extension === null) {
      throw new AppError('MEDIA_TYPE_NOT_ALLOWED', { index: 0, contentType: input.contentType })
    }
    if (input.sizeBytes <= 0) {
      throw new AppError('INVALID_COVER')
    }
    if (input.sizeBytes > COVER_MAX_BYTES) {
      throw new AppError('FILE_TOO_LARGE', { index: 0, maxBytes: COVER_MAX_BYTES })
    }
    const storageKey = buildCoverStorageKey(
      accountId,
      'memories',
      memoryId,
      randomUUID(),
      extension,
    )
    const signed = await this.memoriesStorage.createSignedUploadUrl(storageKey)
    return {
      uploadUrl: signed.uploadUrl,
      storageKey,
      expiresIn: COVER_UPLOAD_URL_TTL_SECONDS,
    }
  }

  async setCover(
    callerUserId: string,
    accountId: string,
    memoryId: string,
    input: SetMemoryCoverInput,
  ): Promise<{ readonly cover: MemoryCover | null }> {
    await this.assertOwnerAccess(callerUserId, memoryId)
    const mediaId = input.mediaId ?? null
    const storageKey = input.storageKey ?? null
    if (mediaId !== null && storageKey !== null) {
      throw new AppError('INVALID_COVER')
    }
    if (storageKey !== null) {
      if (!isOwnedCoverStorageKey(storageKey, accountId, 'memories', memoryId)) {
        throw new AppError('INVALID_COVER')
      }
      const stat = await this.memoriesStorage.stat(storageKey)
      if (stat === null) {
        throw new AppError('MEDIA_NOT_UPLOADED')
      }
    }
    const outcome = await this.repository.setCover(accountId, memoryId, { mediaId, storageKey })
    switch (outcome.status) {
      case 'updated': {
        if (
          outcome.previousCoverStorageKey !== null &&
          outcome.previousCoverStorageKey !== storageKey
        ) {
          await this.memoriesStorage.delete(outcome.previousCoverStorageKey).catch(() => undefined)
        }
        if (outcome.cover === null) {
          return { cover: null }
        }
        const url = await this.memoriesStorage.createSignedReadUrl(
          outcome.cover.storageKey,
          MEDIA_READ_URL_TTL_SECONDS,
        )
        return {
          cover: {
            mediaId: outcome.cover.mediaId,
            url,
            isAuto: outcome.cover.isAuto,
          },
        }
      }
      case 'not_found':
        throw new AppError('NOT_FOUND', { resource: 'memory' })
      case 'invalid_cover':
        throw new AppError('INVALID_COVER')
    }
  }

  private async assertOwnerAccess(userId: string, memoryId: string): Promise<void> {
    const access = await this.accessResolver.resolveMemory(userId, memoryId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    if (access.role !== 'owner') {
      throw new AppError('FORBIDDEN')
    }
  }
}
